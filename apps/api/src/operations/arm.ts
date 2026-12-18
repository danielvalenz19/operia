import { randomUUID } from "node:crypto";
import { Router } from "express";
import { armDecisionInput, armRunInput, armStateInput, armVersionInput, lotIdInput, quoteInput, type ArmResult } from "@operia/contracts";
import { readWorkspaceAccess } from "../core-policy";
import { dateWindow } from "../inventory";
import { ApiError } from "../workspace";
import { armConversation, armDayStart, armKey, armProviderReady } from "./arm-runtime";
import { digest, requireBranch, scoped, validate } from "./context";
import { createQuote } from "./crm-extensions";
import { queueEvent } from "./events";

const runFields = { id: true, version: true, state: true, mode: true, provider: true, branchId: true, conversationId: true,
  result: true, quoteId: true, createdAt: true, finishedAt: true, latencyMs: true, model: true,
  inputTokens: true, outputTokens: true, decidedBy: true, decidedAt: true } as const;
export const arm = Router({ mergeParams: true });

arm.get<"/arm", { slug: string }>("/arm", async (req, res) => {
  const result = await scoped(res, req.params.slug, async (tx, organizationId) => {
    const agent = await tx.armAgent.findUnique({ where: { organizationId }, select: { state: true, published: true, revision: true } });
    const versions = await tx.armVersion.findMany({ where: { organizationId }, orderBy: { number: "desc" }, take: 30 });
    const runs = await tx.armRun.findMany({ where: { organizationId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 30, select: runFields });
    const daily = await tx.armRun.groupBy({ by: ["state"], where: { organizationId, createdAt: { gte: armDayStart() } }, _count: true });
    return { agent, versions, runs, daily, providerReady: armProviderReady() };
  }, { owner: true });
  res.setHeader("Cache-Control", "no-store").json(result);
});

arm.post<"/arm/versions", { slug: string }>("/arm/versions", async (req, res) => {
  const settings = validate(armVersionInput, req.body, "Revisá el nombre, las sucursales y los límites.");
  const version = await scoped(res, req.params.slug, async (tx, organizationId, createdBy) => {
    for (const branch of settings.branchIds) await requireBranch(tx, organizationId, branch);
    await tx.armAgent.upsert({ where: { organizationId }, create: { organizationId, updatedBy: createdBy }, update: {} });
    const latest = await tx.armVersion.findFirst({ where: { organizationId }, orderBy: { number: "desc" }, select: { number: true } });
    return tx.armVersion.create({ data: { organizationId, number: (latest?.number ?? 0) + 1, settings, createdBy } });
  }, { owner: true, write: true });
  res.status(201).json(version);
});

arm.post<"/arm/state", { slug: string }>("/arm/state", async (req, res) => {
  const input = validate(armStateInput, req.body, "Elegí una versión o pausá el agente.");
  const result = await scoped(res, req.params.slug, async (tx, organizationId, updatedBy) => {
    const agent = await tx.armAgent.findUnique({ where: { organizationId } });
    if (!agent || agent.revision !== input.revision) throw new ApiError(409, "La configuración cambió. Actualizá las versiones.");
    if (input.action === "PUBLISH" && !await tx.armVersion.findUnique({ where: { organizationId_number: { organizationId, number: input.version } } })) {
      throw new ApiError(404, "Versión no encontrada.");
    }
    const updated = await tx.armAgent.update({ where: { organizationId }, data: {
      state: input.action === "PUBLISH" ? "ACTIVE" : "PAUSED",
      published: input.action === "PUBLISH" ? input.version : undefined, updatedBy, revision: { increment: 1 },
    }, select: { state: true, published: true, revision: true } });
    await queueEvent(tx, { organizationId, kind: "ARM_AGENT_STATE", referenceId: randomUUID(),
      title: input.action === "PUBLISH" ? "Versión de ARM publicada" : "Agente ARM pausado",
      description: input.action === "PUBLISH" ? `Versión ${input.version}` : undefined });
    return updated;
  }, { owner: true, write: true });
  res.json(result);
});

arm.post<"/arm/runs", { slug: string }>("/arm/runs", async (req, res) => {
  const input = validate(armRunInput, req.body, "Revisá el modo, la sucursal y la consulta.");
  const row = await scoped(res, req.params.slug, async (tx, organizationId, actorId) => {
    const where = armKey(organizationId, input.id);
    const prior = await tx.armRun.findUnique({ where, select: { ...runFields, digest: true } });
    const fingerprint = digest(input);
    if (prior) {
      if (prior.digest !== fingerprint) throw new ApiError(409, "El intento corresponde a otra consulta.");
      const { digest: _digest, ...view } = prior;
      return view;
    }
    const agent = await tx.armAgent.findUnique({ where: { organizationId } });
    const version = input.mode === "PLAYGROUND" ? input.version : agent?.published;
    if (!agent || !version || (input.mode === "CONVERSATION" && agent.state !== "ACTIVE")) {
      throw new ApiError(409, "Guardá una versión y publicala para usarla en conversaciones.");
    }
    const config = await tx.armVersion.findUnique({ where: { organizationId_number: { organizationId, number: version } } });
    if (!config) throw new ApiError(404, "Versión no encontrada.");
    const settings = armVersionInput.parse(config.settings);
    if (!settings.branchIds.includes(input.branchId)) throw new ApiError(403, "La versión no está autorizada para esta sucursal.");
    await requireBranch(tx, organizationId, input.branchId);
    const conversation = input.mode === "CONVERSATION" ? await armConversation(tx, organizationId, input.conversationId) : null;
    if (input.mode === "CONVERSATION" && (!conversation || conversation.state !== "OPEN" || conversation.channel.state !== "ACTIVE"
      || !conversation.customer.active || (conversation.assignedTo && conversation.assignedTo !== actorId))) {
      throw new ApiError(409, "Elegí una conversación abierta y disponible para tu equipo.");
    }
    const usage = await tx.armRun.count({ where: { organizationId, createdAt: { gte: armDayStart() } } });
    const pending = await tx.armRun.count({ where: { organizationId, state: { in: ["QUEUED","RUNNING"] },
      createdAt: { gte: new Date(Date.now() - 120_000) } } });
    if (usage >= settings.dailyLimit || pending >= 2) throw new ApiError(429, "Se alcanzó el límite de ARM.");
    if (input.provider === "OPENAI") {
      // Live model input is limited to the operator's simulated Playground.
      if (!settings.allowPlanning || !armProviderReady() || input.mode !== "PLAYGROUND") throw new ApiError(403, "El modelo está disponible en el entorno de pruebas autorizado.");
      const start = new Date(dateWindow().today.slice(0, 7) + "-01T00:00:00-06:00");
      const quota = await tx.analyticsAiConfig.findUnique({ where: { organizationId }, select: { monthlyRequests: true } });
      const internal = await tx.analyticsAiRun.count({ where: { organizationId, createdAt: { gte: start } } });
      const external = await tx.armRun.count({ where: { organizationId, provider: "OPENAI", createdAt: { gte: start } } });
      if (external + internal >= (quota?.monthlyRequests ?? 100)) throw new ApiError(429, "Se alcanzó la cuota de IA del mes.");
    }
    return tx.armRun.create({ data: { organizationId, branchId: input.branchId, id: input.id, version, actorId,
      agentRevision: agent.revision, conversationId: conversation?.id, conversationVersion: conversation?.controlVersion,
      mode: input.mode, provider: input.provider, digest: fingerprint, input }, select: runFields });
  }, { owner: true, write: true });
  res.status(202).json(row);
});

arm.post<"/arm/runs/:id/decision", { slug: string; id: string }>("/arm/runs/:id/decision", async (req, res) => {
  const id = validate(lotIdInput, req.params.id, "Ejecución inválida.");
  const { action } = validate(armDecisionInput, req.body, "Acción inválida.");
  const row = await scoped(res, req.params.slug, async (tx, organizationId, actorId, role) => {
    const where = armKey(organizationId, id);
    const run = await tx.armRun.findUnique({ where });
    if (!run || run.mode !== "CONVERSATION" || !run.conversationId) throw new ApiError(404, "Ejecución comercial no encontrada.");
    if (action === "APPROVE" && run.state === "APPROVED") return tx.armRun.findUniqueOrThrow({ where, select: runFields });

    const conversation = await armConversation(tx, organizationId, run.conversationId);
    if (!conversation || (conversation.assignedTo && conversation.assignedTo !== actorId)) throw new ApiError(409, "La conversación ya está asignada a otra persona.");
    if (action === "TAKE_OVER") {
      if (!["QUEUED", "RUNNING", "COMPLETED", "HANDOFF"].includes(run.state) || conversation.state !== "OPEN") {
        throw new ApiError(409, "Esta ejecución ya no permite tomar el control.");
      }
      await tx.messageConversation.update({ where: armKey(organizationId, conversation.id), data: { assignedTo: actorId, updatedAt: new Date() } });
      await tx.armRun.updateMany({ where: { organizationId, conversationId: conversation.id, state: { in: ["QUEUED","RUNNING","COMPLETED","HANDOFF"] } },
        data: { state: "SUPERSEDED", decidedBy: actorId, decidedAt: new Date() } });
      await queueEvent(tx, { organizationId, kind: "ARM_HUMAN_HANDOFF", referenceId: run.id, title: "Conversación asignada a una persona" });
      return tx.armRun.findUniqueOrThrow({ where, select: runFields });
    }
    if (run.state !== "COMPLETED" || !run.finishedAt || run.finishedAt.getTime() < Date.now() - 30 * 60_000) {
      throw new ApiError(409, "La propuesta ya no está disponible para revisión.");
    }
    if (action === "REJECT") return tx.armRun.update({ where, data: { state: "REJECTED", decidedBy: actorId, decidedAt: new Date() }, select: runFields });
    const agent = await tx.armAgent.findUnique({ where: { organizationId } });
    if (agent?.state !== "ACTIVE" || agent.published !== run.version || agent.revision !== run.agentRevision
      || conversation.controlVersion !== run.conversationVersion || conversation.state !== "OPEN" || conversation.channel.state !== "ACTIVE") {
      throw new ApiError(409, "La conversación o el agente cambió. Prepará una propuesta nueva.");
    }
    const access = await readWorkspaceAccess(tx, organizationId, req.params.slug, { role, branchRestricted: false });
    if (!access.capabilities.some((cap) => cap.key === "QUOTATIONS" && cap.included && cap.enabled)) throw new ApiError(403, "Cotizaciones requiere una capacidad habilitada.");
    const result = run.result as ArmResult | null;
    const item = result?.products[0];
    if (!item || result?.action !== "QUOTE" || !result.quantity || typeof result.totalCents !== "number") throw new ApiError(409, "La ejecución no tiene una cotización.");
    const quote = await createQuote(tx, organizationId, actorId, quoteInput.parse({
      id: run.id, branchId: run.branchId, customerId: conversation.customerId, validThrough: dateWindow().today,
      lines: [{ productId: item.productId, variantId: item.variantId ?? undefined, quantity: result.quantity }],
    }), (lines, total) => {
      if (total !== result.totalCents || lines[0]!.availableUnits < result.quantity!) {
        throw new ApiError(409, "El precio o la existencia cambió. Prepará una propuesta nueva.");
      }
    });
    return tx.armRun.update({ where, data: { state: "APPROVED", quoteId: quote.id, decidedBy: actorId, decidedAt: new Date() }, select: runFields });
  }, { owner: true, write: true });
  res.json(row);
});
