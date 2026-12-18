import { randomUUID } from "node:crypto";
import { Router } from "express";
import { creditCustomerInput, creditPaymentInput, creditQuery, creditTermsInput, lotIdInput } from "@operia/contracts";
import type { Transaction } from "@operia/database";
import { ApiError, isDuplicate } from "../workspace";
import { dateWindow } from "../inventory";
import { openShift } from "./cash";
import { dateOnly, likeFilter, onceOperation, requireBranch, scoped, validate } from "./context";
import { queueEvent } from "./events";

export const credit = Router({ mergeParams: true });
const pageSize = 25;

function dayDistance(from: Date, to: Date) {
  return Math.floor((Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate())
    - Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate())) / 86_400_000);
}

function emptyAging() {
  return { currentCents: 0, days1To30Cents: 0, days31To60Cents: 0, days61To90Cents: 0, daysOver90Cents: 0 };
}

async function creditUsed(tx: Transaction, organizationId: string, customerId: string) {
  const rows = await tx.$queryRaw<{ usedCents: bigint }[]>`
    SELECT public.operia_credit_used(${organizationId}::uuid, ${customerId}::uuid) AS "usedCents"
  `;
  return Number(rows[0]?.usedCents ?? 0n);
}

async function customerBalanceGroups(tx: Transaction, organizationId: string) {
  const rows = await tx.creditObligation.groupBy({
    by: ["customerId"], where: { organizationId, status: { not: "PAID" } },
    _sum: { amountCents: true, settledCents: true }, _min: { dueOn: true },
  });
  return new Map(rows.map((row) => [row.customerId, {
    balanceCents: (row._sum.amountCents ?? 0) - (row._sum.settledCents ?? 0),
    oldestDueOn: row._min.dueOn ? dateOnly(row._min.dueOn) : null,
  }]));
}

function customerView(customer: {
  id: string; name: string; kind: string; legalName: string | null; taxId: string | null; email: string | null; phone: string | null;
  creditEnabled: boolean; creditBlocked: boolean; creditLimitCents: number; creditTermsDays: number; creditNotes: string | null;
}, balance: { balanceCents: number; overdueCents: number; oldestDueOn: string | null }, usedCents = balance.balanceCents) {
  return {
    ...customer,
    kind: customer.kind === "COMPANY" ? "COMPANY" as const : "PERSON" as const,
    balanceCents: balance.balanceCents,
    overdueCents: balance.overdueCents,
    oldestDueOn: balance.oldestDueOn,
    availableCents: customer.creditEnabled && !customer.creditBlocked ? Math.max(0, customer.creditLimitCents - usedCents) : 0,
  };
}

async function creditCustomerSummary(tx: Transaction, organizationId: string, customerId: string) {
  const customer = await tx.customer.findUnique({
    where: { organizationId_id: { organizationId, id: customerId } },
    select: { id: true, name: true, kind: true, legalName: true, taxId: true, email: true, phone: true, active: true,
      creditEnabled: true, creditBlocked: true, creditLimitCents: true, creditTermsDays: true, creditNotes: true },
  });
  if (!customer || !customer.active) throw new ApiError(404, "Cliente no encontrado.");
  const obligations = await tx.creditObligation.findMany({
    where: { organizationId, customerId, status: { not: "PAID" } },
    select: { dueOn: true, amountCents: true, settledCents: true },
  });
  const balanceCents = obligations.reduce((sum, item) => sum + item.amountCents - item.settledCents, 0);
  const today = new Date(dateWindow().start);
  const overdueCents = obligations.reduce((sum, item) => item.dueOn < today ? sum + item.amountCents - item.settledCents : sum, 0);
  const oldestDue = obligations.map((item) => item.dueOn).sort((a, b) => a.getTime() - b.getTime())[0];
  return customerView(customer, { balanceCents, overdueCents, oldestDueOn: oldestDue ? dateOnly(oldestDue) : null },
    await creditUsed(tx, organizationId, customerId));
}

credit.get<"/credit", { slug: string }>("/credit", async (req, res) => {
  const query = validate(creditQuery, req.query, "Revisá los filtros de cobranza.");
  const exportCsv = req.query.download === "csv";
  const { start: todayStart } = dateWindow();
  const today = dateOnly(todayStart);
  const from = query.from ?? `${today.slice(0, 7)}-01`;
  const to = query.to ?? today;
  if (from > to || Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`) > 366 * 86_400_000) {
    throw new ApiError(400, "Seleccioná un período válido de hasta 367 días.");
  }
  const branchId = query.branch;
  const data = await scoped(res, req.params.slug, async (tx, organizationId) => {
    if (branchId) await requireBranch(tx, organizationId, branchId);
    const branchWhere = { organizationId, branchId, status: { not: "PAID" as const } };
    const agingRows = await tx.creditObligation.groupBy({
      by: ["dueOn"], where: branchWhere, _sum: { amountCents: true, settledCents: true },
    });
    const aging = emptyAging();
    let totalPendingCents = 0;
    let overdueCents = 0;
    for (const row of agingRows) {
      const balance = (row._sum.amountCents ?? 0) - (row._sum.settledCents ?? 0);
      if (balance <= 0) continue;
      totalPendingCents += balance;
      const pastDue = dayDistance(todayStart, row.dueOn);
      if (pastDue <= 0) aging.currentCents += balance;
      else if (pastDue <= 30) { aging.days1To30Cents += balance; overdueCents += balance; }
      else if (pastDue <= 60) { aging.days31To60Cents += balance; overdueCents += balance; }
      else if (pastDue <= 90) { aging.days61To90Cents += balance; overdueCents += balance; }
      else { aging.daysOver90Cents += balance; overdueCents += balance; }
    }
    const fromDate = new Date(`${from}T00:00:00-06:00`);
    const toDate = new Date(`${to}T00:00:00-06:00`);
    toDate.setUTCDate(toDate.getUTCDate() + 1);
    const collected = await tx.creditPayment.aggregate({
      where: { organizationId, branchId, createdAt: { gte: fromDate, lt: toDate } }, _sum: { amountCents: true },
    });

    const branchGroups = await tx.creditObligation.groupBy({
      by: ["customerId"], where: branchWhere, _sum: { amountCents: true, settledCents: true },
    });
    const ids = branchGroups.map((row) => row.customerId);
    const search = query.q ? likeFilter(query.q) : undefined;
    const customerWhere = {
      organizationId, active: true,
      OR: [
        { creditEnabled: true },
        { id: { in: ids } },
      ],
      name: search,
    };
    const [customers, total, globalBalances, globalDebt] = await Promise.all([
      tx.customer.findMany({
        where: customerWhere, select: { id: true, name: true, kind: true, legalName: true, taxId: true, email: true, phone: true,
          creditEnabled: true, creditBlocked: true, creditLimitCents: true, creditTermsDays: true, creditNotes: true },
        orderBy: [{ name: "asc" }, { id: "asc" }], skip: exportCsv ? 0 : (query.page - 1) * pageSize, take: exportCsv ? 50_001 : pageSize,
      }),
      tx.customer.count({ where: customerWhere }),
      customerBalanceGroups(tx, organizationId),
      tx.creditObligation.groupBy({ by: ["customerId", "dueOn"], where: { organizationId, status: { not: "PAID" } },
        _sum: { amountCents: true, settledCents: true } }),
    ]);
    if (exportCsv && total > 50_000) throw new ApiError(413, "La exportación supera 50,000 clientes; aplicá un filtro más específico.");
    const overdueByCustomer = new Map<string, number>();
    const oldestByCustomer = new Map<string, Date>();
    for (const row of globalDebt) {
      const balance = (row._sum.amountCents ?? 0) - (row._sum.settledCents ?? 0);
      if (balance <= 0) continue;
      const oldest = oldestByCustomer.get(row.customerId);
      if (!oldest || row.dueOn < oldest) oldestByCustomer.set(row.customerId, row.dueOn);
      if (row.dueOn < todayStart) overdueByCustomer.set(row.customerId, (overdueByCustomer.get(row.customerId) ?? 0) + balance);
    }
    const customerBalances = new Map<string, { balanceCents: number; overdueCents: number; oldestDueOn: string | null }>();
    for (const [customerId, balance] of globalBalances) customerBalances.set(customerId, {
      ...balance, overdueCents: overdueByCustomer.get(customerId) ?? 0,
      oldestDueOn: oldestByCustomer.has(customerId) ? dateOnly(oldestByCustomer.get(customerId)!) : balance.oldestDueOn,
    });
    const customerRows = await Promise.all(customers.map(async (customer) => customerView(customer, customerBalances.get(customer.id)
      ?? { balanceCents: 0, overdueCents: 0, oldestDueOn: null }, await creditUsed(tx, organizationId, customer.id))));
    const [available] = await tx.$queryRaw<{ totalAvailableCents: bigint }[]>`
      SELECT COALESCE(SUM(GREATEST(c."creditLimitCents"::bigint
        - public.operia_credit_used(c."organizationId", c.id), 0)), 0)::bigint AS "totalAvailableCents"
      FROM public."Customer" c
      WHERE c."organizationId" = ${organizationId}::uuid
        AND c.active = true AND c."creditEnabled" = true AND c."creditBlocked" = false
    `;
    const totalAvailableCents = Number(available?.totalAvailableCents ?? 0n);
    return {
      from, to, totalPendingCents, overdueCents, currentCents: aging.currentCents,
      collectionsCents: collected._sum.amountCents ?? 0, totalAvailableCents, aging,
      customers: customerRows, total, page: query.page, pageSize,
    };
  });
  if (exportCsv) {
    const csvCell = (value: string | number) => {
      const text = String(value);
      const safe = /^\s*[=+@-]|^[\t\r\n]/.test(text) ? `'${text}` : text;
      return `"${safe.replaceAll('"', '""')}"`;
    };
    const rows = ["Cliente,Saldo vencido (Q),Saldo total (Q),Crédito disponible (Q)", ...data.customers.map((customer) =>
      [customer.name, (customer.overdueCents / 100).toFixed(2), (customer.balanceCents / 100).toFixed(2), (customer.availableCents / 100).toFixed(2)].map(csvCell).join(","))];
    res.type("text/csv; charset=utf-8").attachment("cartera-cuadrevo.csv").send("\uFEFF" + rows.join("\r\n"));
    return;
  }
  res.json(data);
});

credit.get<"/credit/customers", { slug: string }>("/credit/customers", async (req, res) => {
  const query = validate(creditQuery, req.query, "Revisá la búsqueda de clientes.");
  const result = await scoped(res, req.params.slug, async (tx, organizationId) => {
    const search = query.q ? likeFilter(query.q) : undefined;
    const where = { organizationId, active: true, creditEnabled: true, name: search };
    const [records, total, balances] = await Promise.all([
      tx.customer.findMany({ where, orderBy: [{ name: "asc" }, { id: "asc" }], skip: (query.page - 1) * pageSize, take: pageSize,
        select: { id: true, name: true, kind: true, legalName: true, taxId: true, email: true, phone: true,
          creditEnabled: true, creditBlocked: true, creditLimitCents: true, creditTermsDays: true, creditNotes: true } }),
      tx.customer.count({ where }),
      customerBalanceGroups(tx, organizationId),
    ]);
    const debt = await tx.creditObligation.groupBy({ by: ["customerId", "dueOn"], where: { organizationId, status: { not: "PAID" } },
      _sum: { amountCents: true, settledCents: true } });
    const overdue = new Map<string, number>();
    const oldest = new Map<string, Date>();
    const today = dateWindow().start;
    for (const row of debt) {
      const outstanding = (row._sum.amountCents ?? 0) - (row._sum.settledCents ?? 0);
      if (outstanding <= 0) continue;
      if (!oldest.has(row.customerId) || row.dueOn < oldest.get(row.customerId)!) oldest.set(row.customerId, row.dueOn);
      if (row.dueOn < today) overdue.set(row.customerId, (overdue.get(row.customerId) ?? 0) + outstanding);
    }
    const views = await Promise.all(records.map(async (customer) => customerView(customer, {
      balanceCents: balances.get(customer.id)?.balanceCents ?? 0, overdueCents: overdue.get(customer.id) ?? 0,
      oldestDueOn: oldest.has(customer.id) ? dateOnly(oldest.get(customer.id)!) : null,
    }, await creditUsed(tx, organizationId, customer.id))));
    return { records: views, total, page: query.page, pageSize };
  });
  res.json(result);
});

credit.post<"/credit/customers", { slug: string }>("/credit/customers", async (req, res) => {
  const input = validate(creditCustomerInput, req.body, "Revisá los datos y las condiciones de crédito.");
  if (input.creditEnabled && input.creditLimitCents < 1) throw new ApiError(400, "Definí un límite mayor que Q0 para habilitar crédito.");
  try {
    const result = await scoped(res, req.params.slug, (tx, organizationId, createdBy) => onceOperation(tx, organizationId, "credit-customer", input, async () => {
      const { id, ...data } = input;
      const created = await tx.customer.create({ data: { ...data, id, organizationId, createdBy }, select: { id: true } });
      return { id: created.id };
    }), { write: true });
    res.status(201).json(result);
  } catch (error) {
    if (isDuplicate(error)) throw new ApiError(409, "Ya existe un cliente con ese correo o teléfono.");
    throw error;
  }
});

credit.post<"/credit/terms", { slug: string }>("/credit/terms", async (req, res) => {
  const input = validate(creditTermsInput, req.body, "Revisá el límite y las condiciones de crédito.");
  if (input.creditEnabled && input.creditLimitCents < 1) throw new ApiError(400, "Definí un límite mayor que Q0 para habilitar crédito.");
  const result = await scoped(res, req.params.slug, (tx, organizationId) => onceOperation(tx, organizationId, "credit-terms", input, async () => {
    const customer = await tx.customer.findUnique({ where: { organizationId_id: { organizationId, id: input.customerId } }, select: { id: true } });
    if (!customer) throw new ApiError(404, "Cliente no encontrado.");
    await tx.customer.update({ where: { organizationId_id: { organizationId, id: customer.id } }, data: {
      creditEnabled: input.creditEnabled, creditBlocked: input.creditBlocked, creditLimitCents: input.creditLimitCents,
      creditTermsDays: input.creditTermsDays, creditNotes: input.creditNotes,
    } });
    const fuelAccount = await tx.fuelCustomer.findUnique({ where: { organizationId_customerId: { organizationId, customerId: customer.id } }, select: { id: true } });
    if (fuelAccount) await tx.fuelCustomer.update({ where: { organizationId_id: { organizationId, id: fuelAccount.id } }, data: {
      creditCents: Math.max(1, input.creditLimitCents), termsDays: input.creditTermsDays,
    } });
    await queueEvent(tx, { organizationId, kind: "CREDIT_TERMS_CHANGED", referenceId: customer.id, title: "Condiciones de crédito actualizadas" });
    return { id: customer.id };
  }), { write: true, owner: true });
  res.json(result);
});

credit.get<"/credit/statement/:customerId", { slug: string; customerId: string }>("/credit/statement/:customerId", async (req, res) => {
  const customerId = validate(lotIdInput, req.params.customerId, "Cliente no encontrado.");
  const statement = await scoped(res, req.params.slug, async (tx, organizationId) => {
    const customer = await creditCustomerSummary(tx, organizationId, customerId);
    const obligations = await tx.creditObligation.findMany({
      where: { organizationId, customerId }, orderBy: [{ dueOn: "asc" }, { issuedOn: "asc" }, { id: "asc" }], take: 200,
      include: { branch: { select: { id: true, name: true } }, sale: { select: { number: true } }, fuelDispatch: { select: { id: true, milliGallons: true } } },
    });
    const payments = await tx.creditPayment.findMany({
      where: { organizationId, customerId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 200,
      include: { applications: { include: { obligation: { include: { sale: { select: { number: true } }, fuelDispatch: { select: { id: true, milliGallons: true } } } } } } },
    });
    return {
      customer, balanceCents: customer.balanceCents,
      obligations: obligations.map((item) => ({
        id: item.id, source: item.source, sourceId: item.saleId ?? item.fuelDispatchId!,
        sourceLabel: item.sale ? `Venta ${item.sale.number.toString()}` : `Despacho de combustible · ${(item.fuelDispatch?.milliGallons ?? 0) / 1000} gal`,
        amountCents: item.amountCents, settledCents: item.settledCents, balanceCents: item.amountCents - item.settledCents,
        issuedOn: dateOnly(item.issuedOn), dueOn: dateOnly(item.dueOn), status: item.status,
        customer: { id: customer.id, name: customer.name }, branch: item.branch,
      })),
      payments: payments.map((item) => ({
        id: item.id, amountCents: item.amountCents, method: item.method, reference: item.reference, createdAt: item.createdAt.toISOString(),
        applications: item.applications.map((application) => ({
          obligationId: application.obligationId, amountCents: application.amountCents,
          sourceLabel: application.obligation.sale ? `Venta ${application.obligation.sale.number.toString()}`
            : `Despacho de combustible · ${(application.obligation.fuelDispatch?.milliGallons ?? 0) / 1000} gal`,
        })),
      })),
    };
  });
  res.json(statement);
});

credit.post<"/credit/payments", { slug: string }>("/credit/payments", async (req, res) => {
  const input = validate(creditPaymentInput, req.body, "Revisá el monto, el medio de pago y las obligaciones.");
  const result = await scoped(res, req.params.slug, (tx, organizationId, actorId) => onceOperation(tx, organizationId, "credit-payment", input, async () => {
    const customer = await tx.customer.findUnique({ where: { organizationId_id: { organizationId, id: input.customerId } },
      select: { id: true, active: true, creditEnabled: true } });
    if (!customer?.active) throw new ApiError(404, "Cliente no encontrado.");
    if (!customer.creditEnabled) throw new ApiError(409, "El crédito está desactivado para este cliente.");
    await requireBranch(tx, organizationId, input.branchId);
    let shiftId: string | null = null;
    if (input.method === "CASH") {
      const shift = await openShift(tx, organizationId, input.cashShiftId!);
      if (shift.branchId !== input.branchId) throw new ApiError(409, "La caja corresponde a otra sucursal.");
      shiftId = shift.id;
    }
    const outstanding = await tx.creditObligation.findMany({
      where: { organizationId, customerId: customer.id, branchId: input.branchId, status: { not: "PAID" } },
      orderBy: [{ dueOn: "asc" }, { issuedOn: "asc" }, { id: "asc" }],
      select: { id: true, amountCents: true, settledCents: true, fuelDispatchId: true },
    });
    const available = new Map(outstanding.map((item) => [item.id, item.amountCents - item.settledCents]));
    let applications: { obligationId: string; amountCents: number }[];
    if (input.allocations?.length) {
      if (new Set(input.allocations.map((item) => item.obligationId)).size !== input.allocations.length) {
        throw new ApiError(400, "No repitas una obligación en el mismo abono.");
      }
      applications = input.allocations;
      const total = applications.reduce((sum, item) => sum + item.amountCents, 0);
      if (total !== input.amountCents || applications.some((item) => (available.get(item.obligationId) ?? 0) < item.amountCents)) {
        throw new ApiError(409, "El abono supera el saldo pendiente o no coincide con sus aplicaciones.");
      }
    } else {
      let remaining = input.amountCents;
      applications = [];
      for (const item of outstanding) {
        const amount = Math.min(remaining, available.get(item.id) ?? 0);
        if (amount > 0) applications.push({ obligationId: item.id, amountCents: amount });
        remaining -= amount;
        if (!remaining) break;
      }
      if (remaining) throw new ApiError(409, "El abono supera el saldo pendiente del cliente en esta sucursal.");
    }
    const byId = new Map(outstanding.map((item) => [item.id, item]));
    const payment = await tx.creditPayment.create({ data: {
      organizationId, id: input.id, customerId: customer.id, branchId: input.branchId, amountCents: input.amountCents,
      method: input.method, reference: input.reference, cashShiftId: shiftId, recordedBy: actorId,
    }, select: { id: true } });
    for (const allocation of applications) {
      const obligation = byId.get(allocation.obligationId);
      if (!obligation) throw new ApiError(404, "Obligación no encontrada en esta sucursal.");
      await tx.creditApplication.create({ data: {
        organizationId, id: randomUUID(), paymentId: payment.id, obligationId: obligation.id, amountCents: allocation.amountCents,
      } });
      const nextSettled = obligation.settledCents + allocation.amountCents;
      await tx.creditObligation.update({ where: { organizationId_id: { organizationId, id: obligation.id } }, data: {
        settledCents: nextSettled, status: nextSettled >= obligation.amountCents ? "PAID" : "PARTIAL",
      } });
      if (obligation.fuelDispatchId) {
        await tx.fuelDispatch.update({ where: { organizationId_id: { organizationId, id: obligation.fuelDispatchId } },
          data: { outstandingCents: { decrement: allocation.amountCents } } });
        await tx.fuelPayment.create({ data: {
          organizationId, id: randomUUID(), dispatchId: obligation.fuelDispatchId, amountCents: allocation.amountCents,
          reference: input.reference, paymentMethod: input.method, cashShiftId: shiftId, recordedBy: actorId,
        } });
      }
    }
    if (shiftId && input.method === "CASH") await tx.cashMovement.create({ data: {
      organizationId, shiftId, actorId, kind: "IN", amountCents: input.amountCents, reason: "Abono a cuenta por cobrar",
    } });
    await queueEvent(tx, { organizationId, kind: "CREDIT_PAYMENT_RECORDED", referenceId: payment.id, title: "Abono registrado" });
    return { id: payment.id, amountCents: input.amountCents, appliedCents: input.amountCents };
  }), { write: true, checkout: true });
  res.status(201).json(result);
});
