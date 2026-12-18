import { randomUUID } from "node:crypto";
import express from "express";
import { db, type Transaction } from "@operia/database";
import { planOptions } from "@operia/contracts";
import { Webhook } from "svix";
import { webPilotEnabled } from "../pilot";
import { ApiError } from "../workspace";
import { scoped } from "./context";
import { recurrenteGateway as gateway } from "./provider";

const statuses = ["active", "paused", "past_due", "cancelled"];
const lifecycle = new Set(["subscription.create", "subscription.cancel", "subscription.pause", "subscription.unpause",
  "subscription.reactivate", "subscription.update", "subscription.past_due", "intent.succeeded", "intent.failed", "refund.create"]);

export function liveBillingKey() {
  if (webPilotEnabled()) return null;
  const key = process.env.OPERIA_RECURRENTE_LIVE_KEY;
  return process.env.OPERIA_LIVE_BILLING === "true" && key?.startsWith("sk_live_") && process.env.OPERIA_RECURRENTE_LIVE_WEBHOOK_SECRET ? key : null;
}

const subscriptionView = { plan: true, amountCents: true, state: true, checkoutUrl: true, currentEndsAt: true, reconciledAt: true } as const;
export const liveBilling = express.Router({ mergeParams: true });

liveBilling.get<"/integrations/billing/live", { slug: string }>("/integrations/billing/live", async (req, res) => {
  const subscription = await scoped(res, req.params.slug, (tx, organizationId) => tx.liveSubscription.findUnique({
    where: { organizationId }, select: subscriptionView,
  }), { owner: true });
  res.json({ enabled: !!liveBillingKey(), subscription });
});

liveBilling.get<"/integrations/billing/live/payments", { slug: string }>("/integrations/billing/live/payments", async (req, res) => {
  const payments = await scoped(res, req.params.slug, (tx, organizationId) => tx.billingPayment.findMany({
    where: { organizationId }, select: { intentId: true, amountCents: true, currency: true, receivedAt: true },
    orderBy: [{ receivedAt: "desc" }, { intentId: "desc" }], take: 50,
  }), { owner: true });
  res.setHeader("Cache-Control", "no-store").json({ payments });
});

liveBilling.post<"/integrations/billing/live/start", { slug: string }>("/integrations/billing/live/start", async (req, res) => {
  const key = liveBillingKey();
  if (!key) throw new ApiError(503, "La facturación real todavía no está configurada.");
  await scoped(res, req.params.slug, async () => true, { owner: true });
  if ((await gateway("test", key)).environment !== "live") throw new ApiError(409, "La cuenta no está en modo de producción.");
  const attempt = await scoped(res, req.params.slug, async (tx, organizationId) => {
    const prior = await tx.liveSubscription.findUnique({ where: { organizationId } });
    if (prior) return { record: prior, created: false };
    const profile = await tx.workspaceProfile.findUnique({ where: { organizationId }, select: { requestedPlan: true } });
    const selected = planOptions.find((entry) => entry.id === profile?.requestedPlan) ?? planOptions[0];
    const plan = await tx.saasPlanVersion.findFirstOrThrow({ where: { plan: selected.id }, orderBy: { version: "desc" } });
    const record = await tx.liveSubscription.create({
      data: { organizationId, attemptId: randomUUID(), plan: plan.plan, planVersion: plan.version, branchLimit: plan.branchLimit, amountCents: plan.amountCents, state: "REQUESTED" },
    });
    return { record, created: true };
  }, { owner: true, write: true });
  if (!attempt.created) {
    res.json({ state: attempt.record.state, checkoutUrl: attempt.record.checkoutUrl });
    return;
  }
  try {
    const checkout = await gateway("checkouts", key, {
      items: [{ name: `Cuadrevo ${attempt.record.plan}`, currency: "GTQ", amount_in_cents: attempt.record.amountCents, quantity: 1,
        charge_type: "recurring", billing_interval: "month", billing_interval_count: 1 }],
      metadata: { operia_attempt: attempt.record.attemptId },
    });
    const checkoutId = checkout.id;
    const url = typeof checkout.checkout_url === "string" ? URL.parse(checkout.checkout_url) : null;
    if (typeof checkoutId !== "string" || !/^ch_[A-Za-z0-9]+$/.test(checkoutId) || url?.origin !== "https://app.recurrente.com") {
      throw new ApiError(502, "Recurrente no devolvió un checkout de producción reconocido.");
    }
    const saved = await scoped(res, req.params.slug, (tx, organizationId) => tx.liveSubscription.update({
      where: { organizationId }, data: { state: "OPEN", checkoutId, checkoutUrl: url.href }, select: subscriptionView,
    }), { owner: true, write: true });
    res.status(201).json(saved);
  } catch (error) {
    await scoped(res, req.params.slug, (tx, organizationId) => tx.liveSubscription.updateMany({
      where: { organizationId, state: "REQUESTED" }, data: { state: "REVIEW" },
    }), { owner: true, write: true });
    throw error;
  }
});

type LiveEvent = {
  event_type?: string; id?: string; sandbox_id?: string | null; status?: string;
  checkout?: { id?: string; live_mode?: boolean } | null;
  subscription?: { id?: string } | null;
  amount_in_cents?: number; currency?: string;
};
type Envelope = LiveEvent & { eventType?: string; data?: LiveEvent };

export const liveBillingWebhook = express.Router();
liveBillingWebhook.post("/", express.raw({ type: "application/json", limit: "128kb" }), async (req, res) => {
  const key = liveBillingKey();
  const secret = process.env.OPERIA_RECURRENTE_LIVE_WEBHOOK_SECRET;
  if (!key || !secret) throw new ApiError(503, "El webhook real todavía no está configurado.");
  const delivery = req.get("svix-id") ?? "";
  if (!Buffer.isBuffer(req.body) || !/^msg_[A-Za-z0-9_]{1,100}$/.test(delivery)) throw new ApiError(400, "Evento inválido.");
  try {
    new Webhook(secret).verify(req.body, {
      "svix-id": delivery, "svix-timestamp": req.get("svix-timestamp") ?? "", "svix-signature": req.get("svix-signature") ?? "",
    });
  } catch {
    throw new ApiError(401, "Firma de Recurrente inválida.");
  }
  let envelope: Envelope;
  try { envelope = JSON.parse(req.body.toString("utf8")); } catch { throw new ApiError(400, "Evento inválido."); }
  if (!envelope || typeof envelope !== "object") throw new ApiError(400, "Evento inválido.");
  const event = envelope.data ?? envelope;
  const type = event.event_type ?? envelope.event_type ?? envelope.eventType ?? "";
  if (event.sandbox_id || envelope.sandbox_id || event.checkout?.live_mode === false) throw new ApiError(403, "Evento de sandbox en el endpoint real.");
  const candidateId = event.subscription?.id ?? (type.startsWith("subscription.") ? event.id : undefined);
  if (!lifecycle.has(type) || (!candidateId && !event.checkout?.id)) { res.status(202).json({ accepted: false }); return; }
  const [tracked] = await db.$queryRaw<{ checkoutId: string; subscriptionId: string | null; amountCents: number }[]>`
    SELECT * FROM operia_live_subscription_candidate(${event.checkout?.id ?? null}, ${candidateId ?? null})
  `;
  if (!tracked) { res.status(202).json({ accepted: false }); return; }
  const subscriptionId = tracked.subscriptionId ?? candidateId;
  if (!subscriptionId || !/^su_[A-Za-z0-9]{1,90}$/.test(subscriptionId) || (candidateId && candidateId !== subscriptionId)) {
    res.status(202).json({ accepted: false }); return;
  }
  const firstPayment = !tracked.subscriptionId;
  const paidIntent = type === "intent.succeeded" && event.status === "succeeded" && event.checkout?.live_mode === true
    && event.checkout.id === tracked.checkoutId && event.currency === "GTQ" && Number.isSafeInteger(event.amount_in_cents)
    && event.amount_in_cents! > 0 && event.amount_in_cents! <= 2_147_483_647
    && typeof event.id === "string" && /^in_[A-Za-z0-9]{1,100}$/.test(event.id);
  if (firstPayment && (!paidIntent || event.amount_in_cents !== tracked.amountCents)) {
    res.status(202).json({ accepted: false }); return;
  }
  const observed = new Date();
  const details = await gateway(`subscriptions/${subscriptionId}`, key);
  if (details.id !== subscriptionId || (details.checkout as { id?: unknown } | undefined)?.id !== tracked.checkoutId
    || typeof details.status !== "string" || !statuses.includes(details.status)) {
    throw new ApiError(502, "La suscripción no coincide con el checkout registrado.");
  }
  const ends = typeof details.current_period_end === "string" ? new Date(details.current_period_end) : null;
  if ((ends && !Number.isFinite(ends.getTime())) || (details.status === "active" && !ends)) throw new ApiError(502, "La suscripción no indica un período válido.");
  const [result] = await db.$queryRaw<{ accepted: boolean }[]>`
    SELECT operia_reconcile_billing_event(${delivery}, ${tracked.checkoutId}, ${subscriptionId}, ${details.status},
      ${ends}, ${observed}, ${firstPayment ? tracked.amountCents : null}::int, ${paidIntent ? event.id! : null}, ${paidIntent ? event.amount_in_cents! : null}::int) AS accepted
  `;
  res.status(result?.accepted ? 200 : 202).json({ accepted: !!result?.accepted });
});

export async function requireLivePlan(tx: Transaction, organizationId: string, permitted: string[]) {
  if (process.env.OPERIA_ENFORCE_LIVE_PLANS !== "true") return;
  const subscription = await tx.liveSubscription.findUnique({ where: { organizationId }, select: {
    state: true, plan: true, currentEndsAt: true, activatedAt: true,
  } });
  if (subscription?.state !== "active" || !subscription.activatedAt || !subscription.currentEndsAt
    || subscription.currentEndsAt <= new Date() || !permitted.includes(subscription.plan)) {
    throw new ApiError(403, "Esta función requiere una suscripción activa al plan correspondiente.");
  }
}
