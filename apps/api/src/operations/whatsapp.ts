import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import express from "express";
import { db } from "@operia/database";
import { lotIdInput, whatsappChannelInput, whatsappConversationInput, whatsappMessageInput } from "@operia/contracts";
import { enforceCommercialPlans } from "../core-policy";
import { ApiError } from "../workspace";
import { scoped, validate } from "./context";
import { providerJson } from "./provider";
import { openCredentials, sealCredentials } from "./provider-secrets";

const callback = express.Router();
export const whatsappWebhook = callback;
const identifier = /^\d{5,30}$/;
const wamid = /^wamid\.[A-Za-z0-9_+=./-]{1,240}$/;
const channelFields = { id: true, wabaId: true, phoneNumberId: true, displayPhone: true, state: true, verifiedAt: true } as const;
const secretScope = (organizationId: string, numberId: string) => `whatsapp:${organizationId}:${numberId}`;

function metaConfig() {
  const { OPERIA_META_APP_SECRET: secret, OPERIA_META_VERIFY_TOKEN: verify, OPERIA_META_GRAPH_VERSION: version } = process.env;
  if (!secret || secret.length < 16 || !verify || verify.length < 24 || !version || !/^v\d{2}\.0$/.test(version)) {
    throw new ApiError(503, "La integración de Meta requiere configuración de la plataforma.");
  }
  return { secret, verify, graph: `https://graph.facebook.com/${version}` };
}

function secureEqual(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

callback.get("/", (req, res) => {
  const { verify } = metaConfig();
  const challenge = req.query["hub.challenge"];
  const token = req.query["hub.verify_token"];
  if (req.query["hub.mode"] !== "subscribe" || typeof challenge !== "string" || !/^\d{1,32}$/.test(challenge)
    || typeof token !== "string" || !secureEqual(verify, token)) throw new ApiError(403, "Verificación de Meta inválida.");
  res.type("text/plain").send(challenge);
});

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
const entries = (value: unknown) => Array.isArray(value) ? value.map(record) : [];
const string = (value: unknown) => typeof value === "string" ? value : "";

function metaTime(value: unknown) {
  if (typeof value !== "string" || !/^\d{9,11}$/.test(value)) return null;
  const time = new Date(Number(value) * 1000);
  return time.getTime() <= Date.now() + 300_000 ? time : null;
}

callback.post("/", express.raw({ type: "application/json", limit: "128kb" }), async (req, res) => {
  const { secret } = metaConfig();
  if (!Buffer.isBuffer(req.body)) throw new ApiError(400, "Se requiere el cuerpo original de Meta.");
  const signature = req.get("x-hub-signature-256") ?? "";
  if (!/^sha256=[0-9a-f]{64}$/.test(signature) || !secureEqual(signature, "sha256=" + createHmac("sha256", secret).update(req.body).digest("hex"))) {
    throw new ApiError(401, "Firma de Meta inválida.");
  }
  let payload;
  try { payload = record(JSON.parse(req.body.toString("utf8"))); } catch { throw new ApiError(400, "Evento de Meta inválido."); }
  if (payload.object !== "whatsapp_business_account") { res.sendStatus(200); return; }
  for (const entry of entries(payload.entry)) {
    const waba = string(entry.id);
    if (!identifier.test(waba)) continue;
    for (const change of entries(entry.changes)) {
      if (change.field !== "messages") continue;
      const value = record(change.value);
      const numberId = string(record(value.metadata).phone_number_id);
      if (value.messaging_product !== "whatsapp" || !identifier.test(numberId)) continue;
      for (const incoming of entries(value.messages)) {
        const mid = string(incoming.id);
        const sender = string(incoming.from);
        const time = metaTime(incoming.timestamp);
        const kind = incoming.type === "text" ? "TEXT" : "UNSUPPORTED";
        const content = kind === "TEXT" ? string(record(incoming.text).body).trim().slice(0, 4096) : "Contenido pendiente de soporte.";
        if (!wamid.test(mid) || !/^[1-9]\d{7,14}$/.test(sender) || !time || !content) continue;
        await db.$queryRaw`SELECT public.operia_receive_whatsapp(${waba}, ${numberId}, ${"+" + sender}, ${mid}, ${kind}, ${content}, ${time}, ${enforceCommercialPlans()})`;
      }
      for (const update of entries(value.statuses)) {
        const mid = string(update.id);
        const state = string(update.status).toUpperCase();
        const time = metaTime(update.timestamp);
        if (!wamid.test(mid) || !time || !["SENT", "DELIVERED", "READ", "FAILED"].includes(state)) continue;
        await db.$queryRaw`SELECT public.operia_whatsapp_status(${waba}, ${numberId}, ${mid}, ${state}, ${time})`;
      }
    }
  }
  res.sendStatus(200);
});

const conversationFields = { id: true, phone: true, state: true, consent: true, consentAt: true, consentBy: true, consentEvidence: true,
  assignedTo: true, lastInboundAt: true, updatedAt: true, customer: { select: { id: true, name: true, active: true } },
  channel: { select: { id: true, displayPhone: true, state: true } } } as const;
const messageFields = { id: true, direction: true, kind: true, state: true, content: true, actorId: true, createdAt: true } as const;
const root = "/communications/whatsapp";
const conversationKey = (organizationId: string, id: string) => ({ organizationId_id: { organizationId, id } });
type Params = { slug: string; id: string };

export const whatsapp = express.Router({ mergeParams: true });

whatsapp.get<string, { slug: string }>(root, async (req, res) => {
  const data = await scoped(res, req.params.slug, async (tx, organizationId, actorId) => {
    const channels = await tx.messageChannel.findMany({ where: { organizationId }, select: channelFields });
    const conversations = await tx.messageConversation.findMany({ where: { organizationId }, select: conversationFields,
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }], take: 100 });
    const team = await tx.membership.findMany({ where: { organizationId, role: "OWNER", branchRestricted: false },
      select: { userId: true, user: { select: { name: true } } } });
    return { channels, conversations, team: team.map(({ userId, user }) => ({ id: userId, name: user.name })), actorId };
  }, { owner: true });
  res.setHeader("Cache-Control", "no-store").json(data);
});

whatsapp.post<string, { slug: string }>(root + "/channels", async (req, res) => {
  const input = validate(whatsappChannelInput, req.body, "Revisá el ID de WABA, número y token de Meta.");
  const { graph } = metaConfig();
  await scoped(res, req.params.slug, async (tx, organizationId) => sealCredentials(secretScope(organizationId, input.phoneNumberId), input.token), { owner: true });
  const response = await providerJson(`${graph}/${input.wabaId}/phone_numbers?fields=id,display_phone_number&limit=100`, {
    method: "GET", headers: { Authorization: "Bearer " + input.token },
  });
  const match = entries(response.data).find((phone) => phone.id === input.phoneNumberId);
  const displayPhone = string(match?.display_phone_number);
  if (!displayPhone || displayPhone.length > 40) throw new ApiError(409, "Meta no confirmó que el número pertenece a esta cuenta.");
  const result = await scoped(res, req.params.slug, async (tx, organizationId, createdBy) => {
    const saved = await tx.messageChannel.findFirst({ where: { organizationId, phoneNumberId: input.phoneNumberId }, select: channelFields });
    const credentials = sealCredentials(secretScope(organizationId, input.phoneNumberId), input.token);
    const data = { wabaId: input.wabaId, displayPhone, credentials, verifiedAt: new Date(), state: "ACTIVE" };
    return saved ? tx.messageChannel.update({ where: conversationKey(organizationId, saved.id), data, select: channelFields })
      : tx.messageChannel.create({ data: { ...data, organizationId, id: randomUUID(), phoneNumberId: input.phoneNumberId, createdBy }, select: channelFields });
  }, { owner: true, write: true });
  res.status(201).json(result);
});

whatsapp.post<string, Params>(root + "/channels/:id/revoke", async (req, res) => {
  const id = validate(lotIdInput, req.params.id, "Canal inválido.");
  const result = await scoped(res, req.params.slug, (tx, organizationId) => tx.messageChannel.updateMany({
    where: { organizationId, id }, data: { state: "REVOKED", credentials: "" },
  }), { owner: true, write: true });
  if (!result.count) throw new ApiError(404, "Canal no encontrado.");
  res.json({ state: "REVOKED" });
});

whatsapp.get<string, Params>(root + "/conversations/:id", async (req, res) => {
  const id = validate(lotIdInput, req.params.id, "Conversación inválida.");
  const result = await scoped(res, req.params.slug, async (tx, organizationId) => {
    const conversation = await tx.messageConversation.findUnique({ where: conversationKey(organizationId, id), select: conversationFields });
    if (!conversation) throw new ApiError(404, "Conversación no encontrada.");
    const messages = await tx.conversationMessage.findMany({ where: { organizationId, conversationId: id },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 200, select: messageFields });
    return { conversation, messages: messages.reverse() };
  }, { owner: true });
  res.setHeader("Cache-Control", "no-store").json(result);
});

whatsapp.post<string, Params>(root + "/conversations/:id", async (req, res) => {
  const id = validate(lotIdInput, req.params.id, "Conversación inválida.");
  const input = validate(whatsappConversationInput, req.body, "Revisá la acción de conversación.");
  const result = await scoped(res, req.params.slug, async (tx, organizationId, actorId) => {
    const where = conversationKey(organizationId, id);
    if (!await tx.messageConversation.findUnique({ where, select: { id: true } })) throw new ApiError(404, "Conversación no encontrada.");
    if (input.action === "ASSIGN") {
      if (input.userId && !await tx.membership.findFirst({ where: { organizationId, userId: input.userId, role: "OWNER", branchRestricted: false }, select: { userId: true } })) {
        throw new ApiError(400, "Asigná la conversación a una persona autorizada de esta empresa.");
      }
      return tx.messageConversation.update({ where, data: { assignedTo: input.userId, updatedAt: new Date() }, select: conversationFields });
    }
    if (input.action === "CONSENT") return tx.messageConversation.update({ where, data: {
      consent: input.consent, consentEvidence: input.evidence, consentAt: new Date(), consentBy: actorId,
    }, select: conversationFields });
    return tx.messageConversation.update({ where, data: { state: input.action === "CLOSE" ? "CLOSED" : "OPEN" }, select: conversationFields });
  }, { owner: true, write: true });
  res.json(result);
});

export function serviceWindow(lastInboundAt: Date | null, now = Date.now()) {
  return !!lastInboundAt && lastInboundAt.getTime() <= now && now - lastInboundAt.getTime() < 86_400_000;
}

whatsapp.post<string, Params>(root + "/conversations/:id/messages", async (req, res) => {
  const id = validate(lotIdInput, req.params.id, "Conversación inválida.");
  const input = validate(whatsappMessageInput, req.body, "Escribí un mensaje o nota interna.");
  const prepared = await scoped(res, req.params.slug, async (tx, organizationId, actorId) => {
    const key = { organizationId, id: input.id };
    const prior = await tx.conversationMessage.findUnique({ where: conversationKey(organizationId, input.id) });
    const direction = input.kind === "NOTE" ? "NOTE" : "OUTBOUND";
    if (prior) {
      if (prior.conversationId !== id || prior.content !== input.text || prior.direction !== direction) throw new ApiError(409, "El intento ya corresponde a otro mensaje.");
      return { state: prior.state, outbound: null };
    }
    const conversation = await tx.messageConversation.findUnique({ where: conversationKey(organizationId, id),
      include: { channel: true, customer: { select: { active: true } } } });
    if (!conversation) throw new ApiError(404, "Conversación no encontrada.");
    let outbound: { url: string; token: string; to: string; channelId: string } | null = null;
    if (direction === "OUTBOUND") {
      if (conversation.state !== "OPEN" || conversation.channel.state !== "ACTIVE" || !conversation.customer.active ||
        conversation.consent !== "GRANTED" || !serviceWindow(conversation.lastInboundAt)
        || (conversation.assignedTo && conversation.assignedTo !== actorId)) {
        throw new ApiError(409, "Para responder se requiere un canal activo, conversación abierta, consentimiento operativo y ventana de 24 horas.");
      }
      const { graph } = metaConfig();
      outbound = { url: `${graph}/${conversation.channel.phoneNumberId}/messages`, channelId: conversation.channelId,
        token: openCredentials(secretScope(organizationId, conversation.channel.phoneNumberId), conversation.channel.credentials), to: conversation.phone.slice(1) };
    }
    const state = outbound ? "SENDING" : "INTERNAL";
    await tx.conversationMessage.create({ data: { ...key, conversationId: id, direction, kind: input.kind, state, content: input.text, actorId } });
    await tx.messageConversation.update({ where: conversationKey(organizationId, id), data: { updatedAt: new Date() }, select: { id: true } });
    return { state, outbound };
  }, { owner: true, write: true });
  if (!prepared.outbound) { res.json({ id: input.id, state: prepared.state }); return; }
  const { url, token, to, channelId } = prepared.outbound;
  let externalId = "";
  try {
    const reply = await providerJson(url, { method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to, type: "text", text: { preview_url: false, body: input.text } }) });
    externalId = string(entries(reply.messages)[0]?.id);
  } catch {
    // The request may have reached Meta before the connection failed.
  }
  const state = await scoped(res, req.params.slug, async (tx, organizationId) => {
    const accepted = wamid.test(externalId);
    const [delivery] = accepted ? await tx.$queryRaw<{ state: string | null }[]>`SELECT public.operia_whatsapp_recorded_status(${organizationId}::uuid, ${channelId}::uuid, ${externalId}) AS state` : [];
    const state = accepted ? delivery?.state ?? "ACCEPTED" : "UNKNOWN";
    await tx.conversationMessage.update({ where: conversationKey(organizationId, input.id),
      data: { state, externalId: accepted ? externalId : null }, select: { id: true } });
    return state;
  }, { owner: true, write: true });
  res.status(201).json({ id: input.id, state });
});
