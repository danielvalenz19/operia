import { Router } from "express";
import { expenseFilter, expenseInput } from "@operia/contracts";
import { ApiError } from "../workspace";
import { dateWindow } from "../inventory";
import { cashExpected, openShift } from "./cash";
import { dateOnly, onceOperation, requireBranch, scoped, validate } from "./context";
import { queueEvent } from "./events";

export const expenses = Router({ mergeParams: true });
const pageSize = 25;

expenses.get<"/expenses", { slug: string }>("/expenses", async (req, res) => {
  const filter = validate(expenseFilter, req.query, "Elegí una sucursal y un período válido.");
  const today = dateWindow().today;
  const from = filter.from ?? `${today.slice(0, 7)}-01`;
  const to = filter.to ?? today;
  if (from > to || Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`) > 366 * 86_400_000) {
    throw new ApiError(400, "Seleccioná un período válido de hasta 367 días.");
  }
  const result = await scoped(res, req.params.slug, async (tx, organizationId) => {
    await requireBranch(tx, organizationId, filter.branch);
    const where = { organizationId, branchId: filter.branch, businessDate: { gte: new Date(from), lte: new Date(to) } };
    const [records, total] = await Promise.all([
      tx.operationalExpense.findMany({ where, orderBy: [{ businessDate: "desc" }, { createdAt: "desc" }, { id: "asc" }],
        skip: (filter.page - 1) * pageSize, take: pageSize, include: { branch: { select: { id: true, name: true } } } }),
      tx.operationalExpense.count({ where }),
    ]);
    return { from, to, records: records.map((item) => ({ ...item, businessDate: dateOnly(item.businessDate), createdAt: item.createdAt.toISOString() })), total, page: filter.page, pageSize };
  }, { owner: true });
  res.json(result);
});

expenses.post<"/expenses", { slug: string }>("/expenses", async (req, res) => {
  const input = validate(expenseInput, req.body, "Revisá la categoría, fecha, importe y medio de pago.");
  if (input.businessDate > dateWindow().today) throw new ApiError(400, "La fecha del gasto no puede estar en el futuro.");
  if (input.method === "CASH" && input.businessDate !== dateWindow().today) {
    throw new ApiError(400, "Los gastos en efectivo se registran el día del turno de caja.");
  }
  const result = await scoped(res, req.params.slug, async (tx, organizationId, actorId) => onceOperation(tx, organizationId, "operational-expense", input, async () => {
    await requireBranch(tx, organizationId, input.branchId);
    let shiftId: string | null = null;
    if (input.method === "CASH") {
      const shift = await openShift(tx, organizationId, input.cashShiftId!);
      if (shift.branchId !== input.branchId) throw new ApiError(409, "La caja pertenece a otra sucursal.");
      if (await cashExpected(tx, organizationId, shift.id, shift.openingCents) < input.amountCents) {
        throw new ApiError(409, "El gasto supera el efectivo disponible en la caja.");
      }
      shiftId = shift.id;
    }
    await tx.operationalExpense.create({ data: {
      ...input, organizationId, cashShiftId: shiftId, businessDate: new Date(input.businessDate), recordedBy: actorId,
    }, select: { id: true } });
    if (shiftId) await tx.cashMovement.create({ data: {
      organizationId, shiftId, actorId, kind: "OUT", amountCents: -input.amountCents,
      reason: `Gasto · ${input.category}: ${input.description}`.slice(0, 180),
    } });
    await queueEvent(tx, { organizationId, kind: "EXPENSE_RECORDED", referenceId: input.id, title: "Gasto operativo registrado" });
    return { id: input.id, amountCents: input.amountCents };
  }), { owner: true, write: true });
  res.status(201).json(result);
});
