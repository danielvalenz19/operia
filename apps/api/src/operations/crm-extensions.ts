import { createHash, randomBytes, randomUUID } from "node:crypto";
import { Router } from "express";
import { crmActivityInput, lotIdInput, quoteAction, quoteInput } from "@operia/contracts";
import { db, type Transaction } from "@operia/database";
import { enforceCommercialPlans } from "../core-policy";
import { dateWindow } from "../inventory";
import { ApiError } from "../workspace";
import { dateOnly, likeFilter, onceOperation, requireBranch, scoped, validate } from "./context";

type Params = { slug: string; id: string };
export type QuoteLine = { productId: string; variantId: string | null; quantity: number; expectedCents: number; sku: string; description: string; availableUnits: number };
type QuoteSnapshot = { customerName: string; branchName: string; opportunityTitle?: string | null; discountReason: string | null; lines: QuoteLine[] };
const quoteKey = (organizationId: string, id: string) => ({ organizationId_id: { organizationId, id } });
const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");

function quoteView<T extends { validUntil: Date; state: string; shareHash: string | null }>(quote: T) {
  const { shareHash, ...view } = quote;
  return { ...view, shareActive: !!shareHash && quote.validUntil > new Date() && ["ISSUED", "ACCEPTED"].includes(quote.state),
    state: ["DRAFT", "ISSUED", "ACCEPTED"].includes(quote.state) && quote.validUntil <= new Date() ? "EXPIRED" : quote.state };
}

export const crmExtensions = Router({ mergeParams: true });
const quotes = "/crm/quotes";

crmExtensions.get<string, { slug: string }>(quotes, async (req, res) => {
  const rows = await scoped(res, req.params.slug, (tx, organizationId) => tx.crmQuote.findMany({
    where: { organizationId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 100,
  }), { owner: true });
  res.setHeader("Cache-Control", "no-store").json({ quotes: rows.map(quoteView) });
});

crmExtensions.post<string, { slug: string }>(quotes, async (req, res) => {
  const input = validate(quoteInput, req.body, "Revisá cliente, sucursal, artículos, vigencia y descuento.");
  const result = await scoped(res, req.params.slug, (tx, organizationId, createdBy) =>
    createQuote(tx, organizationId, createdBy, input), { owner: true, write: true });
  res.status(201).json(quoteView(result));
});

export function quoteTotal(lines: Pick<QuoteLine, "expectedCents" | "quantity">[], discountCents: number) {
  const totalCents = lines.reduce((total, line) => total + line.expectedCents * line.quantity, 0) - discountCents;
  if (totalCents <= 0 || totalCents > 100_000_000) throw new ApiError(400, "Revisá el total de la cotización.");
  return totalCents;
}

export async function createQuote(tx: Transaction, organizationId: string, createdBy: string,
  input: ReturnType<typeof quoteInput.parse>, verify?: (lines: QuoteLine[], totalCents: number) => void) {
  const validUntil = new Date(new Date(input.validThrough + "T00:00:00-06:00").getTime() + 86_400_000);
  if (input.discountCents && !input.discountReason) throw new ApiError(400, "Ingresá el motivo del descuento.");
  await onceOperation(tx, organizationId, "CRM_QUOTE", input, async () => {
    if (input.validThrough < dateOnly(dateWindow().start) || validUntil.getTime() - Date.now() > 366 * 86_400_000) {
      throw new ApiError(400, "La cotización debe vencer entre hoy y un año.");
    }
    const branch = await requireBranch(tx, organizationId, input.branchId);
    const customer = await tx.customer.findUnique({ where: quoteKey(organizationId, input.customerId), select: { name: true, active: true } });
    if (!customer?.active) throw new ApiError(404, "Contacto activo no encontrado.");
    const opportunity = input.opportunityId ? await tx.opportunity.findUnique({
      where: quoteKey(organizationId, input.opportunityId), select: { customerId: true, title: true, stage: true },
    }) : null;
    if (input.opportunityId && (opportunity?.customerId !== input.customerId || opportunity.stage === "LOST")) {
      throw new ApiError(409, "Elegí una oportunidad vigente de este contacto.");
    }
    const lines: QuoteLine[] = [];
    const seen = new Set<string>();
    for (const line of input.lines) {
      const product = await tx.product.findUnique({ where: quoteKey(organizationId, line.productId),
        include: { variants: { where: { active: true }, select: { id: true, name: true, sku: true, priceCents: true } } } });
      if (!product?.active || product.trackSerialized || product.restricted) throw new ApiError(409, "El artículo requiere revisión de catálogo.");
      const variant = product.variants.find((candidate) => candidate.id === line.variantId);
      if ((line.variantId && !variant) || (!line.variantId && product.variants.length)) throw new ApiError(409, "Elegí una variante activa.");
      const variantId = variant?.id ?? null;
      const itemKey = `${product.id}:${variantId}`;
      if (seen.has(itemKey)) throw new ApiError(400, "Consolidá las cantidades del mismo artículo.");
      seen.add(itemKey);
      const expectedCents = variant?.priceCents ?? product.priceCents;
      if (expectedCents <= 0) throw new ApiError(409, "El artículo requiere precio.");
      const available = await tx.lot.aggregate({ where: { organizationId, productId: product.id, variantId,
        branchId: branch.id, quarantined: false, quantity: { gt: 0 }, OR: [{ expiresAt: null }, { expiresAt: { gte: dateWindow().start } }] },
        _sum: { quantity: true } });
      lines.push({ productId: product.id, variantId, quantity: line.quantity, expectedCents,
        sku: variant?.sku ?? product.sku, description: variant ? `${product.name} · ${variant.name}` : product.name, availableUnits: available._sum.quantity ?? 0 });
    }
    const totalCents = quoteTotal(lines, input.discountCents);
    verify?.(lines, totalCents);
    await tx.crmQuote.create({ data: { organizationId, id: input.id, branchId: branch.id, customerId: input.customerId, opportunityId: input.opportunityId,
      totalCents, discountCents: input.discountCents, validUntil, createdBy,
      snapshot: { lines, customerName: customer.name, branchName: branch.name, opportunityTitle: opportunity?.title ?? null, discountReason: input.discountReason ?? null } } });
    return { id: input.id };
  });
  return tx.crmQuote.findUniqueOrThrow({ where: quoteKey(organizationId, input.id) });
}

crmExtensions.post<string, Params>(quotes + "/:id/action", async (req, res) => {
  const id = validate(lotIdInput, req.params.id, "Cotización inválida.");
  const input = validate(quoteAction, req.body, "Acción inválida.");
  const result = await scoped(res, req.params.slug, async (tx, organizationId, actorId) => {
    const where = quoteKey(organizationId, id);
    const quote = await tx.crmQuote.findUnique({ where });
    if (!quote) throw new ApiError(404, "Cotización no encontrada.");
    if (quote.version !== input.version) throw new ApiError(409, "La cotización cambió. Actualizá su estado.");
    if (quote.validUntil <= new Date()) throw new ApiError(409, "La cotización venció.");
    const audit = () => tx.crmQuoteEvent.create({ data: {
      organizationId, id: randomUUID(), quoteId: id, actorId, action: input.action,
      evidence: input.evidence ?? (input.action === "ISSUE" && quote.discountCents ? "Descuento aprobado" : null),
    }, select: { id: true } });
    if (input.action === "SHARE" || input.action === "REVOKE_LINK") {
      if (!["ISSUED", "ACCEPTED"].includes(quote.state)) throw new ApiError(409, "Emití la cotización antes de compartirla.");
      const token = input.action === "SHARE" ? randomBytes(32).toString("base64url") : null;
      const saved = await tx.crmQuote.update({ where, data: { shareHash: token && tokenHash(token), version: { increment: 1 } } });
      await audit();
      return { quote: quoteView(saved), token };
    }
    const transition = { ISSUE: ["DRAFT", "ISSUED"], ACCEPT: ["ISSUED", "ACCEPTED"], REJECT: ["ISSUED", "REJECTED"],
      CANCEL: [["DRAFT", "ISSUED", "ACCEPTED"], "CANCELLED"] } as const;
    const [from, state] = transition[input.action];
    if (!(typeof from === "string" ? quote.state === from : (from as readonly string[]).includes(quote.state))) {
      throw new ApiError(409, "La cotización no admite esa transición.");
    }
    if (input.action === "ISSUE" && quote.discountCents > 0 && input.approveDiscount !== true) {
      throw new ApiError(409, "Confirmá la aprobación del descuento antes de emitir.");
    }
    if ((input.action === "ACCEPT" || input.action === "REJECT") && !input.evidence) throw new ApiError(400, "Registrá cómo confirmó el cliente su decisión.");
    const saved = await tx.crmQuote.update({ where, data: { state, version: { increment: 1 },
      decisionBy: actorId, decisionAt: new Date(), ...(["CANCELLED", "REJECTED"].includes(state) ? { shareHash: null } : {}) } });
    await audit();
    return { quote: quoteView(saved) };
  }, { owner: true, write: true });
  res.setHeader("Cache-Control", "no-store").json(result);
});

export const sharedQuotes = Router();
sharedQuotes.get<{ token: string }>("/:token", async (req, res) => {
  res.set({ "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow" });
  if (!/^[\w-]{43}$/.test(req.params.token)) throw new ApiError(404, "Cotización no disponible.");
  const [result] = await db.$queryRaw<{ document: object | null }[]>`SELECT public.operia_read_shared_quote(${tokenHash(req.params.token)}, ${enforceCommercialPlans()}) AS document`;
  if (!result?.document) throw new ApiError(404, "Cotización no disponible.");
  res.json(result.document);
});

type SaleFromQuote = {
  quoteId?: string; branchId: string; customerId?: string; discountCents: number; discountReason?: string | null;
  items: { productId: string; variantId: string | null; quantity: number; expectedCents: number; presentationId: string | null; serializedItemId: string | null }[];
};

export async function validateSaleQuote(tx: Transaction, organizationId: string, sale: SaleFromQuote, id: string) {
  const quote = await tx.crmQuote.findUnique({ where: quoteKey(organizationId, id) });
  if (!quote || quote.state !== "ACCEPTED" || quote.validUntil <= new Date()) throw new ApiError(409, "Seleccioná una cotización aceptada y vigente.");
  const snapshot = quote.snapshot as QuoteSnapshot;
  if (quote.branchId !== sale.branchId || quote.customerId !== sale.customerId || quote.discountCents !== sale.discountCents
    || snapshot.discountReason !== (sale.discountReason ?? null) || sale.items.length !== snapshot.lines.length ||
    sale.items.some((item, index) => {
      const line = snapshot.lines[index]!;
      return !!item.presentationId || !!item.serializedItemId || item.productId !== line.productId || item.variantId !== line.variantId
        || item.quantity !== line.quantity || item.expectedCents !== line.expectedCents;
    })) throw new ApiError(409, "La venta debe respetar los artículos, el cliente, la sucursal y el descuento cotizados.");
}

crmExtensions.get<string, Params>("/crm/contacts/:id/profile", async (req, res) => {
  const id = validate(lotIdInput, req.params.id, "Contacto inválido.");
  const result = await scoped(res, req.params.slug, async (tx, organizationId) => {
    const customer = await tx.customer.findUnique({ where: quoteKey(organizationId, id) });
    if (!customer) throw new ApiError(404, "Contacto no encontrado.");
    const [sales, obligations, opportunities, activities] = await Promise.all([
      tx.retailSale.findMany({ where: { organizationId, customerId: id }, orderBy: { createdAt: "desc" }, take: 15,
        select: { id: true, number: true, totalCents: true, createdAt: true, returns: { select: { totalCents: true } } } }),
      tx.creditObligation.aggregate({ where: { organizationId, customerId: id, status: { not: "PAID" } },
        _sum: { amountCents: true, settledCents: true } }),
      tx.opportunity.findMany({ where: { organizationId, customerId: id }, take: 30, orderBy: { updatedAt: "desc" } }),
      tx.crmActivity.findMany({ where: { organizationId, customerId: id }, orderBy: { createdAt: "desc" }, take: 80 }),
    ]);
    return { customer, outstandingCents: (obligations._sum.amountCents ?? 0) - (obligations._sum.settledCents ?? 0),
      sales: sales.map(({ number, returns, ...sale }) => ({ ...sale, number: number.toString(),
        returnedCents: returns.reduce((sum, entry) => sum + entry.totalCents, 0) })), opportunities, activities };
  }, { owner: true });
  res.setHeader("Cache-Control", "no-store").json(result);
});

crmExtensions.get<string, { slug: string }>("/crm/activities", async (req, res) => {
  const { slug } = req.params;
  const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";
  const tasks = await scoped(res, slug, (tx, organizationId) => tx.crmActivity.findMany({
    where: { organizationId, kind: "TASK", completedAt: null, ...(q ? { title: likeFilter(q) } : {}) },
    orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }], take: 100, include: { customer: { select: { name: true } } },
  }), { owner: true });
  res.json({ tasks });
});

crmExtensions.post<string, Params>("/crm/contacts/:id/activities", async (req, res) => {
  const customerId = validate(lotIdInput, req.params.id, "Contacto inválido.");
  const input = validate(crmActivityInput, req.body, "Revisá tipo, asunto y vencimiento.");
  const activity = await scoped(res, req.params.slug, async (tx, organizationId, createdBy) => {
    const attempt = { ...input, customerId };
    await onceOperation(tx, organizationId, "CRM_ACTIVITY", attempt, async () => {
      if (!await tx.customer.findUnique({ where: quoteKey(organizationId, customerId), select: { id: true } })) throw new ApiError(404, "Contacto no encontrado.");
      await tx.crmActivity.create({ data: { organizationId, customerId, id: input.id, kind: input.kind, title: input.title,
        dueAt: input.dueAt && new Date(input.dueAt), createdBy } });
      return { id: input.id };
    });
    return tx.crmActivity.findUniqueOrThrow({ where: quoteKey(organizationId, input.id) });
  }, { owner: true, write: true });
  res.status(201).json(activity);
});

crmExtensions.post<string, Params>("/crm/activities/:id/complete", async (req, res) => {
  const id = validate(lotIdInput, req.params.id, "Actividad inválida.");
  const activity = await scoped(res, req.params.slug, async (tx, organizationId) => {
    const where = quoteKey(organizationId, id);
    const task = await tx.crmActivity.findUnique({ where });
    if (task?.kind !== "TASK") throw new ApiError(404, "Tarea no encontrada.");
    return task.completedAt ? task : tx.crmActivity.update({ where, data: { completedAt: new Date() } });
  }, { owner: true, write: true });
  res.json(activity);
});
