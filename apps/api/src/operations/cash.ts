import { Router } from "express";
import { cashEntryInput, closeShiftInput, lotIdInput, openShiftInput } from "@operia/contracts";
import type { Transaction } from "@operia/database";
import { queueEvent } from "./events";
import { ApiError } from "../workspace";
import { onceOperation, requireBranch, scoped, validate } from "./context";

export const cash = Router({ mergeParams: true });

export async function cashExpected(tx: Transaction, organizationId: string, shiftId: string, initial: number) {
  const result = await tx.cashMovement.aggregate({ where: { organizationId, shiftId }, _sum: { amountCents: true } });
  return initial + (result._sum.amountCents ?? 0);
}

export async function openShift(tx: Transaction, organizationId: string, id: string) {
  const shift = await tx.cashShift.findUnique({ where: { organizationId_id: { organizationId, id } } });
  if (!shift || shift.closedAt) throw new ApiError(409, "Abrí una caja para realizar esta operación.");
  return shift;
}

cash.get<"/cash", { slug: string }>("/cash", async (req, res) => {
  const branchId = validate(lotIdInput, req.query.branch, "Elegí una sucursal.");
  const data = await scoped(res, req.params.slug, async (tx, organizationId) => {
    await requireBranch(tx, organizationId, branchId);
    const where = { organizationId, branchId };
    const current = await tx.cashShift.findFirst({ where: { ...where, closedAt: null } });
    const history = await tx.cashShift.findMany({
      where: { ...where, closedAt: { not: null } }, orderBy: { closedAt: "desc" }, take: 25,
      select: { id: true, openedAt: true, closedAt: true, expectedCents: true, countedCents: true, closingNote: true },
    });
    const movements = current ? await tx.cashMovement.findMany({
      where: { organizationId, shiftId: current.id }, orderBy: { createdAt: "desc" }, take: 50,
    }) : [];
    return { history, movements, current: current ? { ...current, expectedCents: await cashExpected(tx, organizationId, current.id, current.openingCents) } : null };
  }, { checkout: true });
  res.json(data);
});

cash.post<"/cash/open", { slug: string }>("/cash/open", async (req, res) => {
  const data = validate(openShiftInput, req.body, "Revisá el saldo de apertura.");
  const result = await scoped(res, req.params.slug, (tx, organizationId, actorId) => onceOperation(tx, organizationId, "cash-open", data, async () => {
    await requireBranch(tx, organizationId, data.branchId);
    if (await tx.cashShift.findFirst({ where: { organizationId, branchId: data.branchId, closedAt: null } })) {
      throw new ApiError(409, "Esta sucursal ya tiene una caja abierta.");
    }
    await tx.cashShift.create({ data: { ...data, organizationId, openedBy: actorId } });
    return { id: data.id };
  }), { write: true, checkout: true });
  res.json(result);
});

cash.post<"/cash/movements", { slug: string }>("/cash/movements", async (req, res) => {
  const data = validate(cashEntryInput, req.body, "Revisá el monto y el motivo del movimiento.");
  const result = await scoped(res, req.params.slug, (tx, organizationId, actorId) => onceOperation(tx, organizationId, "cash-movement", data, async () => {
    const shift = await openShift(tx, organizationId, data.shiftId);
    const amountCents = data.kind === "OUT" ? -data.amountCents : data.amountCents;
    if (amountCents < 0 && await cashExpected(tx, organizationId, shift.id, shift.openingCents) < -amountCents) {
      throw new ApiError(409, "El egreso supera el efectivo disponible.");
    }
    await tx.cashMovement.create({ data: { ...data, organizationId, actorId, amountCents } });
    return { id: data.id };
  }), { write: true, checkout: true });
  res.json(result);
});

cash.post<"/cash/close", { slug: string }>("/cash/close", async (req, res) => {
  const data = validate(closeShiftInput, req.body, "Revisá el monto del arqueo.");
  const result = await scoped(res, req.params.slug, (tx, organizationId, actorId, role) => onceOperation(tx, organizationId, "cash-close", data, async () => {
    const shift = await openShift(tx, organizationId, data.shiftId);
    const expectedCents = await cashExpected(tx, organizationId, shift.id, shift.openingCents);
    if (expectedCents !== data.countedCents && role !== "OWNER") throw new ApiError(403, "Un administrador debe aprobar el cierre con diferencia.");
    if (expectedCents !== data.countedCents && !data.reason) throw new ApiError(400, "Registrá una nota para explicar la diferencia de caja.");
    await tx.cashShift.update({
      where: { organizationId_id: { organizationId, id: shift.id } },
      data: { closedAt: new Date(), closedBy: actorId, expectedCents, countedCents: data.countedCents, closingNote: data.reason },
    });
    await queueEvent(tx, { organizationId, kind: "CASH_CLOSED", referenceId: shift.id, title: "Caja cerrada" });
    return { id: shift.id, expectedCents, differenceCents: data.countedCents - expectedCents };
  }), { write: true, checkout: true });
  res.json(result);
});
