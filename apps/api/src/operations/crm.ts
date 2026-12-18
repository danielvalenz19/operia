import { requireLivePlan } from "./live-billing";
import type { Transaction } from "@operia/database";
import { Router, type Response } from "express";
import { crmQuery, customerInput, opportunityInput, opportunityStageInput } from "@operia/contracts";
import { ApiError, isDuplicate } from "../workspace";
import { likeFilter, onceOperation, scoped, validate } from "./context";

export const crm = Router({ mergeParams: true });
const pageSize = 25;

function crmScope<T>(res: Response, slug: string, run: (tx: Transaction, organizationId: string, actor: string) => Promise<T>, options: { owner: true; write?: boolean }) {
  return scoped(res, slug, async (tx, organizationId, actor) => {
    await requireLivePlan(tx, organizationId, ["CONNECT", "INTELLIGENCE"]);
    return run(tx, organizationId, actor);
  }, options);
}
const contactFields = { id: true, name: true, email: true, phone: true, kind: true, legalName: true, taxId: true } as const;

crm.get<"/crm/customers", { slug: string }>("/crm/customers", async (req, res) => {
  const { page, q } = validate(crmQuery, req.query, "Revisá la búsqueda.");
  const result = await crmScope(res, req.params.slug, async (tx, organizationId) => {
    const search = q ? likeFilter(q) : undefined;
    const where = { organizationId, OR: search ? [{ name: search }, { email: search }, { phone: search }] : undefined };
    const records = await tx.customer.findMany({
      where, select: contactFields, orderBy: [{ name: "asc" }, { id: "asc" }], skip: (page - 1) * pageSize, take: pageSize,
    });
    return { records, total: await tx.customer.count({ where }), page, pageSize };
  }, { owner: true });
  res.json(result);
});

crm.post<"/crm/customers", { slug: string }>("/crm/customers", async (req, res) => {
  const input = validate(customerInput, req.body, "Revisá el nombre, el correo y el teléfono.");
  try {
    const result = await crmScope(res, req.params.slug, (tx, organizationId, createdBy) => onceOperation(tx, organizationId, "crm-customer", input,
      () => tx.customer.create({ data: { ...input, organizationId, createdBy }, select: { id: true } })), { owner: true, write: true });
    res.json(result);
  } catch (error) {
    if (isDuplicate(error)) throw new ApiError(409, "Ya existe un contacto con ese correo o teléfono.");
    throw error;
  }
});

crm.get<"/crm/opportunities", { slug: string }>("/crm/opportunities", async (req, res) => {
  const { page } = validate(crmQuery, req.query, "Página inválida.");
  const result = await crmScope(res, req.params.slug, async (tx, organizationId) => {
    const where = { organizationId };
    const records = await tx.opportunity.findMany({
      where, orderBy: [{ updatedAt: "desc" }, { id: "asc" }], skip: (page - 1) * pageSize, take: pageSize,
      select: { id: true, title: true, stage: true, version: true, updatedAt: true, customer: { select: { id: true, name: true } } },
    });
    return { records, total: await tx.opportunity.count({ where }), page, pageSize };
  }, { owner: true });
  res.json(result);
});

crm.post<"/crm/opportunities", { slug: string }>("/crm/opportunities", async (req, res) => {
  const input = validate(opportunityInput, req.body, "Ingresá el asunto y elegí un contacto válido.");
  const result = await crmScope(res, req.params.slug, (tx, organizationId, createdBy) => onceOperation(tx, organizationId, "crm-opportunity", input, async () => {
    const customer = await tx.customer.findUnique({
      where: { organizationId_id: { organizationId, id: input.customerId } }, select: { id: true },
    });
    if (!customer) throw new ApiError(404, "Contacto no encontrado.");
    return tx.opportunity.create({ data: { ...input, organizationId, createdBy }, select: { id: true, version: true } });
  }), { owner: true, write: true });
  res.json(result);
});

crm.post<"/crm/opportunities/stage", { slug: string }>("/crm/opportunities/stage", async (req, res) => {
  const input = validate(opportunityStageInput, req.body, "Elegí una etapa válida.");
  const result = await crmScope(res, req.params.slug, (tx, organizationId) => onceOperation(tx, organizationId, "crm-opportunity-stage", input, async () => {
    const current = await tx.opportunity.findUnique({ where: { organizationId_id: { organizationId, id: input.opportunityId } } });
    if (!current) throw new ApiError(404, "Oportunidad no encontrada.");
    if (current.version !== input.version) throw new ApiError(409, "La oportunidad cambió. Actualizá su estado.");
    return tx.opportunity.update({
      where: { organizationId_id: { organizationId, id: current.id } },
      data: { stage: input.stage, version: { increment: 1 } }, select: { id: true, version: true },
    });
  }), { owner: true, write: true });
  res.json(result);
});
