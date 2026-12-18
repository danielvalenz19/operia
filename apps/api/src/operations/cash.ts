import { Router } from "express";
import { cashEntryInput, cashFilter, cashRegisterInput, closeShiftInput, openShiftInput, type RegisterKind } from "@operia/contracts";
import type { Transaction } from "@operia/database";
import { queueEvent } from "./events";
import { ApiError, isDuplicate } from "../workspace";
import { onceOperation, requireBranch, scoped, validate } from "./context";

export const cash = Router({ mergeParams: true });

async function requireFuelCash(tx: Transaction, organizationId: string, kind: RegisterKind, role: string) {
  if (kind !== "FUEL") return;
  if (role !== "OWNER") throw new ApiError(403, "La caja de estación requiere administración.");
  const override = await tx.organizationCapability.findUnique({
    where: { organizationId_capability: { organizationId, capability: "FUEL_MANAGEMENT" } },
  });
  if (override?.enabled === false) throw new ApiError(403, "Esta capacidad no está habilitada para tu empresa.");
  if (!await tx.fuelSettings.findUnique({ where: { organizationId } })) throw new ApiError(409, "Activá Gasolineras primero.");
}

export async function cashExpected(tx: Transaction, organizationId: string, shiftId: string, initial: number) {
  const result = await tx.cashMovement.aggregate({ where: { organizationId, shiftId }, _sum: { amountCents: true } });
  return initial + (result._sum.amountCents ?? 0);
}

export async function openShift(tx: Transaction, organizationId: string, id: string, kind?: RegisterKind) {
  const shift = await tx.cashShift.findUnique({ where: { organizationId_id: { organizationId, id } }, include: { register: { select: { kind: true } } } });
  if (!shift || shift.closedAt || (kind && shift.register.kind !== kind)) throw new ApiError(409, "Abrí una caja para realizar esta operación.");
  return shift;
}

cash.get<"/cash", { slug: string }>("/cash", async (req, res) => {
  const { branch: branchId, register, kind } = validate(cashFilter, req.query, "Elegí una sucursal y una caja válidas.");
  const data = await scoped(res, req.params.slug, async (tx, organizationId, _actor, role) => {
    await requireFuelCash(tx, organizationId, kind, role);
    await requireBranch(tx, organizationId, branchId);
    const registers = await tx.cashRegister.findMany({
      where: { organizationId, branchId, kind }, orderBy: [{ isDefault: "desc" }, { name: "asc" }],
      select: { id: true, name: true, isDefault: true, shifts: { where: { closedAt: null }, take: 1, select: { id: true } } },
    });
    const selected = register ?? registers[0]?.id;
    if (!selected || !registers.some(({ id }) => id === selected)) throw new ApiError(404, "Caja no encontrada.");
    const where = { organizationId, branchId, registerId: selected };
    const current = await tx.cashShift.findFirst({ where: { ...where, closedAt: null } });
    const history = await tx.cashShift.findMany({
      where: { ...where, closedAt: { not: null } }, orderBy: { closedAt: "desc" }, take: 25,
      select: { id: true, openedAt: true, closedAt: true, expectedCents: true, countedCents: true, closingNote: true },
    });
    const movements = current ? await tx.cashMovement.findMany({
      where: { organizationId, shiftId: current.id }, orderBy: { createdAt: "desc" }, take: 50,
    }) : [];
    return { registerId: selected, registers: registers.map(({ shifts, ...entry }) => ({ ...entry, openShiftId: shifts[0]?.id ?? null })),
      history, movements, current: current ? { ...current, expectedCents: await cashExpected(tx, organizationId, current.id, current.openingCents) } : null };
  }, { checkout: true });
  res.json(data);
});

cash.post<"/cash/registers", { slug: string }>("/cash/registers", async (req, res) => {
  const input = validate(cashRegisterInput, req.body, "Revisá el nombre y la sucursal de la caja.");
  try {
    const data = await scoped(res, req.params.slug, (tx, organizationId, _actor, role) =>
      onceOperation(tx, organizationId, "cash-register", input, async () => {
        await requireBranch(tx, organizationId, input.branchId);
        await requireFuelCash(tx, organizationId, input.kind, role);
        return tx.cashRegister.create({ data: { ...input, organizationId }, select: { id: true } });
      }), { owner: true, write: true });
    res.json(data);
  } catch (error) {
    if (isDuplicate(error)) throw new ApiError(409, "Ya existe una caja con ese nombre.");
    throw error;
  }
});

cash.post<"/cash/open", { slug: string }>("/cash/open", async (req, res) => {
  const data = validate(openShiftInput, req.body, "Revisá el saldo de apertura.");
  const result = await scoped(res, req.params.slug, (tx, organizationId, actorId, role) => onceOperation(tx, organizationId, "cash-open", data, async () => {
    await requireBranch(tx, organizationId, data.branchId);
    const registerId = data.registerId ?? data.branchId;
    const register = await tx.cashRegister.findUnique({ where: { organizationId_branchId_id: { organizationId, branchId: data.branchId, id: registerId } } });
    if (!register) throw new ApiError(404, "Caja no encontrada.");
    await requireFuelCash(tx, organizationId, register.kind, role);
    if (await tx.cashShift.findFirst({ where: { organizationId, branchId: data.branchId, registerId, closedAt: null } })) {
      throw new ApiError(409, "Esta caja ya tiene un turno abierto.");
    }
    await tx.cashShift.create({ data: { ...data, registerId, organizationId, openedBy: actorId } });
    return { id: data.id };
  }), { write: true, checkout: true });
  res.json(result);
});

cash.post<"/cash/movements", { slug: string }>("/cash/movements", async (req, res) => {
  const data = validate(cashEntryInput, req.body, "Revisá el monto y el motivo del movimiento.");
  const result = await scoped(res, req.params.slug, (tx, organizationId, actorId, role) => onceOperation(tx, organizationId, "cash-movement", data, async () => {
    const shift = await openShift(tx, organizationId, data.shiftId);
    await requireFuelCash(tx, organizationId, shift.register.kind, role);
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
    await requireFuelCash(tx, organizationId, shift.register.kind, role);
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
