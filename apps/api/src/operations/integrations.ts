import { randomUUID } from "node:crypto";
import { Router } from "express";
import { fiscalPrepareInput, planOptions } from "@operia/contracts";
import { ApiError } from "../workspace";
import { providerJson, recurrenteGateway as gateway } from "./provider";
import { scoped, validate } from "./context";

export const integrations = Router({ mergeParams: true });

function credentials(slug: string) {
  const recurrente = process.env.OPERIA_BILLING_TEST_ORG === slug ? process.env.OPERIA_RECURRENTE_TEST_KEY : undefined;
  const fiscal = process.env.OPERIA_FEL_TEST_ORG === slug && process.env.OPERIA_FEL_TEST_USERNAME && process.env.OPERIA_FEL_TEST_PASSWORD
    ? { Username: process.env.OPERIA_FEL_TEST_USERNAME, Password: process.env.OPERIA_FEL_TEST_PASSWORD }
    : null;
  return { recurrente: recurrente?.startsWith("sk_test_") ? recurrente : undefined, fiscal };
}

integrations.get<"/integrations", { slug: string }>("/integrations", async (req, res) => {
  const configured = credentials(req.params.slug);
  const result = await scoped(res, req.params.slug, async (tx, organizationId) => {
    const fiscal = await tx.fiscalConnection.findUnique({ where: { organizationId }, select: { status: true, checkedAt: true, taxId: true } });
    const profile = await tx.workspaceProfile.findUnique({ where: { organizationId }, select: { taxId: true, certifier: true } });
    const billing = await tx.billingAttempt.findUnique({ where: { organizationId },
      select: { state: true, plan: true, amountCents: true, checkoutUrl: true, checkedAt: true,
        subscriptionId: true, subscriptionStatus: true, subscriptionCheckedAt: true, currentPeriodEnd: true, nextPaymentAttemptAt: true, scheduledEnd: true },

    });
    const documents = await tx.fiscalPreparation.findMany({
      where: { organizationId }, orderBy: { createdAt: "desc" }, take: 50,
      select: { saleId: true, recipient: true, provider: true, createdAt: true, sale: { select: { number: true, totalCents: true } } },
    });
    return {
      fiscalReady: !!configured.fiscal && profile?.certifier === "DIGIFACT",
      billingReady: !!configured.recurrente,
      fiscal: fiscal?.taxId === profile?.taxId && profile?.certifier === "DIGIFACT" ? fiscal : null,
      billing, preparations: documents.map((item) => ({ ...item, sale: { ...item.sale, number: item.sale.number.toString() } })),
    };
  }, { owner: true });
  res.json(result);
});

integrations.post<"/integrations/fel/check", { slug: string }>("/integrations/fel/check", async (req, res) => {
  const config = credentials(req.params.slug).fiscal;
  if (!config) throw new ApiError(409, "Faltan las credenciales de pruebas de Digifact para esta empresa.");
  const profile = await scoped(res, req.params.slug, (tx, organizationId) => tx.workspaceProfile.findUnique({ where: { organizationId } }), { owner: true });
  if (!profile?.taxId || profile.certifier !== "DIGIFACT") throw new ApiError(409, "Completá el NIT y elegí Digifact en Configuración.");
  const tax = profile.taxId.replaceAll("-", "").toUpperCase();
  if (!/^[0-9]{3,11}[0-9K]$/.test(tax) || !config.Username.toUpperCase().startsWith(`GT.${tax.padStart(12, "0")}.`)) {
    throw new ApiError(409, "El NIT del perfil no coincide con las credenciales de pruebas.");
  }
  const persist = (status: string) => scoped(res, req.params.slug, (tx, organizationId) => tx.fiscalConnection.upsert({
    where: { organizationId },
    create: { organizationId, checkedAt: new Date(), status, taxId: profile.taxId! },
    update: { checkedAt: new Date(), status, taxId: profile.taxId! },
    select: { checkedAt: true, status: true },
  }), { owner: true, write: true });
  let token;
  try {
    token = await providerJson("https://testnucgt.digifact.com/api/login/get_token", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(config),
    });
  } catch (error) {
    await persist("ERROR");
    throw error;
  }
  if (typeof token.token !== "string" || !token.token) {
    await persist("ERROR");
    throw new ApiError(502, "Digifact no confirmó las credenciales de pruebas.");
  }
  res.json(await persist("TEST_AUTHENTICATED"));
});

integrations.post<"/integrations/fel/prepare", { slug: string }>("/integrations/fel/prepare", async (req, res) => {
  const data = validate(fiscalPrepareInput, req.body, "Revisá el nombre e identificación del receptor.");
  const prepared = await scoped(res, req.params.slug, async (tx, organizationId, actorId) => {
    const key = { organizationId, saleId: data.saleId };
    const before = await tx.fiscalPreparation.findUnique({ where: { organizationId_saleId: key } });
    if (before) {
      if (before.recipient !== data.recipient || before.recipientId !== data.recipientId) throw new ApiError(409, "La venta ya tiene una preparación con otros datos.");
      return { saleId: before.saleId };
    }
    const profile = await tx.workspaceProfile.findUnique({ where: { organizationId } });
    if (!profile?.legalName || !profile.taxId || !profile.certifier) throw new ApiError(409, "Completá la razón social, el NIT y el certificador en Configuración.");
    const sale = await tx.retailSale.findUnique({
      where: { organizationId_id: { organizationId, id: data.saleId } },
      select: { number: true, businessDate: true, totalCents: true, discountCents: true,
        branch: { select: { name: true } }, returns: { select: { id: true } },
        items: { select: { sku: true, productName: true, unitName: true, quantity: true, unitPriceCents: true } } },
    });
    if (!sale) throw new ApiError(404, "Venta no encontrada.");
    if (sale.returns.length) throw new ApiError(409, "La venta tiene devoluciones y requiere revisión tributaria.");
    const { number, businessDate, returns, ...snapshot } = sale;
    return tx.fiscalPreparation.create({ data: {
      ...key, recipient: data.recipient, recipientId: data.recipientId, provider: profile.certifier,
      issuerName: profile.legalName, issuerTaxId: profile.taxId, actorId,
      snapshot: { ...snapshot, number: number.toString(), businessDate: businessDate.toISOString().slice(0, 10), currency: "GTQ" },
    }, select: { saleId: true } });
  }, { owner: true, write: true });
  res.status(201).json(prepared);
});

integrations.post<"/integrations/billing/start", { slug: string }>("/integrations/billing/start", async (req, res) => {
  const key = credentials(req.params.slug).recurrente;
  if (!key) throw new ApiError(409, "Falta la llave de sandbox de Recurrente para esta empresa.");
  await scoped(res, req.params.slug, async () => true, { owner: true });
  const environment = await gateway("test", key);
  if (environment.environment !== "sandbox") throw new ApiError(409, "Se requiere una llave de sandbox.");
  const attempt = await scoped(res, req.params.slug, async (tx, organizationId) => {
    const previous = await tx.billingAttempt.findUnique({ where: { organizationId } });
    if (previous) {
      if (previous.state === "OPEN" || previous.state === "VERIFIED") return { record: previous, created: false };
      throw new ApiError(409, "Hay una prueba pendiente de conciliación con Recurrente.");
    }
    const profile = await tx.workspaceProfile.findUnique({ where: { organizationId } });
    const plan = planOptions.find((entry) => entry.id === profile?.requestedPlan) ?? planOptions[0];
    return { record: await tx.billingAttempt.create({
      data: { organizationId, attemptId: randomUUID(), plan: plan.id, amountCents: plan.cents, state: "REQUESTED" },
    }), created: true };
  }, { owner: true, write: true });
  if (!attempt.created) { res.json({ state: attempt.record.state, checkoutUrl: attempt.record.checkoutUrl }); return; }

  try {
    const result = await gateway("checkouts", key, {
      items: [{ name: `Cuadrevo ${attempt.record.plan}`, currency: "GTQ", amount_in_cents: attempt.record.amountCents, quantity: 1,
        charge_type: "recurring", billing_interval: "month", billing_interval_count: 1 }],
      metadata: { operia_attempt: attempt.record.attemptId },
    });
    if (typeof result.id !== "string" || !/^ch_[a-z0-9]+$/i.test(result.id) || typeof result.checkout_url !== "string") {
      throw new ApiError(502, "Recurrente no devolvió una sesión de prueba válida.");
    }
    const url = new URL(result.checkout_url);
    if (url.origin !== "https://app.recurrente.com") throw new ApiError(502, "Recurrente devolvió una dirección inesperada.");
    const record = await scoped(res, req.params.slug, (tx, organizationId) => tx.billingAttempt.update({
      where: { organizationId }, data: { state: "OPEN", checkoutId: String(result.id), checkoutUrl: url.href },
      select: { state: true, checkoutUrl: true },
    }), { owner: true, write: true });
    res.status(201).json(record);
  } catch (error) {
    await scoped(res, req.params.slug, (tx, organizationId) => tx.billingAttempt.updateMany({
      where: { organizationId, state: "REQUESTED" }, data: { state: "REVIEW" },
    }), { owner: true, write: true });
    throw error;
  }
});

integrations.post<"/integrations/billing/check", { slug: string }>("/integrations/billing/check", async (req, res) => {
  const key = credentials(req.params.slug).recurrente;
  if (!key) throw new ApiError(409, "Falta la llave de sandbox de Recurrente para esta empresa.");
  const attempt = await scoped(res, req.params.slug, (tx, organizationId) => tx.billingAttempt.findUnique({ where: { organizationId } }), { owner: true });
  if (!attempt?.checkoutId) throw new ApiError(409, "No hay un checkout disponible para verificar.");
  const record = await gateway(`checkouts/${encodeURIComponent(attempt.checkoutId)}`, key);
  if (record.live_mode !== false || record.currency !== "GTQ" || record.total_in_cents !== attempt.amountCents || record.id !== attempt.checkoutId) {
    throw new ApiError(409, "El importe o ambiente de la sesión requiere revisión.");
  }
  const status = await scoped(res, req.params.slug, async (tx, organizationId) => {
    if (record.status === "paid") await tx.billingAttempt.updateMany({
      where: { organizationId, state: "OPEN" }, data: { state: "VERIFIED", checkedAt: new Date(), checkoutUrl: null },
    });
    return tx.billingAttempt.findUnique({ where: { organizationId }, select: { state: true, checkedAt: true } });
  }, { owner: true, write: true });
  res.json(status);
});

function providerDate(value: unknown) {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T/.test(value)) throw new ApiError(502, "Fecha de suscripción inválida.");
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) throw new ApiError(502, "Fecha de suscripción inválida.");
  return parsed;
}

integrations.post<"/integrations/billing/subscription", { slug: string }>("/integrations/billing/subscription", async (req, res) => {
  const key = credentials(req.params.slug).recurrente;
  if (!key) throw new ApiError(409, "Falta la llave de sandbox de Recurrente para esta empresa.");
  const linked = await scoped(res, req.params.slug, (tx, organizationId) => tx.billingAttempt.findUnique({
    where: { organizationId }, select: { checkoutId: true, subscriptionId: true },
  }), { owner: true });
  if (!linked?.subscriptionId || !linked.checkoutId) throw new ApiError(409, "La suscripción aún no está vinculada al pago de prueba.");
  const checkedAt = new Date();
  const reply = await gateway(`subscriptions/${encodeURIComponent(linked.subscriptionId)}`, key);
  const checkout = reply.checkout as { id?: unknown } | null | undefined;
  const allowed = ["active", "paused", "past_due", "cancelled"];
  if (reply.id !== linked.subscriptionId || checkout?.id !== linked.checkoutId || typeof reply.status !== "string" || !allowed.includes(reply.status)) {
    throw new ApiError(502, "La suscripción de prueba no coincide con el checkout registrado.");
  }
  const snapshot = {
    subscriptionStatus: reply.status, subscriptionCheckedAt: checkedAt,
    currentPeriodEnd: providerDate(reply.current_period_end), nextPaymentAttemptAt: providerDate(reply.next_payment_attempt_at),
    scheduledEnd: providerDate(reply.cancel_at),
  };
  await scoped(res, req.params.slug, (tx, organizationId) => tx.billingAttempt.updateMany({
    where: { organizationId, ...linked, OR: [{ subscriptionCheckedAt: null }, { subscriptionCheckedAt: { lt: checkedAt } }] },
    data: snapshot,
  }), { owner: true, write: true });
  res.json({ refreshed: true });
});
