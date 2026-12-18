import { Router } from "express";
import { reportFilter, reportRows, type Report } from "@operia/contracts";
import type { Transaction } from "@operia/database";
import { dateWindow } from "../inventory";
import { ApiError } from "../workspace";
import { dateOnly, requireBranch, scoped, validate } from "./context";

export const reporting = Router({ mergeParams: true });

async function summary(tx: Transaction, organizationId: string, branchId: string, from: Date, to: Date): Promise<Report> {
  const branch = await requireBranch(tx, organizationId, branchId);
  const { start, horizon } = dateWindow();
  const dateFilter = { gte: from, lte: to };
  const scope = { organizationId, branchId };
  const retail = await tx.retailSale.findMany({
    where: { ...scope, businessDate: dateFilter }, take: 5001,
    select: { totalCents: true, payments: { select: { method: true, amountCents: true } }, items: { select: {
      allocations: { select: { units: true, unitCostCents: true } },
    } } },
  });
  const outDate = new Date(to);
  outDate.setUTCDate(outDate.getUTCDate() + 1);
  const returns = await tx.retailReturn.findMany({
    where: { organizationId, sale: { branchId }, createdAt: { gte: new Date(`${dateOnly(from)}T00:00:00-06:00`), lt: new Date(`${dateOnly(outDate)}T00:00:00-06:00`) } },
    select: { totalCents: true, knownCostCents: true, uncostedUnits: true, sale: { select: { items: { select: { allocations: { select: { units: true, unitCostCents: true } } } } } } },
    take: 5001,
  });
  const purchases = await tx.purchaseItem.findMany({
    where: { organizationId, receipt: { branchId, businessDate: dateFilter } },
    select: { quantity: true, unitCostCents: true },
    take: 5001,
  });
  const collectionStart = new Date(`${dateOnly(from)}T00:00:00-06:00`);
  const collectionEnd = new Date(`${dateOnly(outDate)}T00:00:00-06:00`);
  const [creditSales, collections, expenseItems] = await Promise.all([
    tx.retailSale.aggregate({ where: { ...scope, businessDate: dateFilter }, _sum: { creditCents: true } }),
    tx.creditPayment.aggregate({ where: { ...scope, createdAt: { gte: collectionStart, lt: collectionEnd } }, _sum: { amountCents: true } }),
    tx.operationalExpense.findMany({ where: { ...scope, businessDate: dateFilter }, select: { amountCents: true, method: true }, take: 5001 }),
  ]);
  if ([retail, returns, purchases, expenseItems].some((items) => items.length > 5000)) throw new ApiError(400, "Seleccioná un período más corto para generar el reporte.");
  const byProduct = await tx.lot.groupBy({
    by: ["productId"], where: { ...scope, quarantined: false, OR: [{ expiresAt: null }, { expiresAt: { gte: start } }] }, _sum: { quantity: true },
  });
  const stock = new Map(byProduct.map((item) => [item.productId, item._sum.quantity ?? 0]));
  const minimums = await tx.product.findMany({ where: { organizationId, active: true, minimumStock: { gt: 0 } }, select: { id: true, minimumStock: true } });
  let cashSalesCents = 0, electronicCents = 0, costCents = 0, uncostedUnits = 0;
  function valueStock(allocations: { units: number; unitCostCents: number | null }[], direction: number) {
    for (const row of allocations) {
      if (row.unitCostCents === null) uncostedUnits += row.units;
      else costCents += direction * row.units * row.unitCostCents;
    }
  }
  for (const sale of retail) {
    for (const payment of sale.payments) {
      if (payment.method === "CASH") cashSalesCents += payment.amountCents;
      else electronicCents += payment.amountCents;
    }
    for (const line of sale.items) valueStock(line.allocations, 1);
  }
  for (const item of returns) {
    if (item.knownCostCents === null) {
      for (const line of item.sale.items) valueStock(line.allocations, -1);
    } else {
      costCents -= Number(item.knownCostCents);
      uncostedUnits += item.uncostedUnits ?? 0;
    }
  }
  const soldCents = retail.reduce((sum, item) => sum + item.totalCents, 0);
  const returnedCents = returns.reduce((sum, item) => sum + item.totalCents, 0);
  const expensesCents = expenseItems.reduce((sum, item) => sum + item.amountCents, 0);
  const cashExpensesCents = expenseItems.filter((item) => item.method === "CASH").reduce((sum, item) => sum + item.amountCents, 0);
  return {
    from: dateOnly(from), to: dateOnly(to), branchName: branch.name, sales: retail.length, soldCents, returnedCents,
    netCents: soldCents - returnedCents, cashSalesCents, electronicCents, costCents, uncostedUnits,
    creditSalesCents: creditSales._sum.creditCents ?? 0, collectionsCents: collections._sum.amountCents ?? 0,
    expensesCents, cashExpensesCents, nonCashExpensesCents: expensesCents - cashExpensesCents,
    grossMarginCents: uncostedUnits ? null : soldCents - returnedCents - costCents,
    stockUnits: [...stock.values()].reduce((sum, quantity) => sum + quantity, 0),
    stockLow: minimums.filter((product) => (stock.get(product.id) ?? 0) < product.minimumStock).length,
    expiringLots: await tx.lot.count({ where: { ...scope, quarantined: false, quantity: { gt: 0 }, expiresAt: { gte: start, lte: horizon } } }),
    expiredLots: await tx.lot.count({ where: { ...scope, quantity: { gt: 0 }, expiresAt: { lt: start } } }),
    purchaseCents: purchases.reduce((sum, item) => sum + item.quantity * item.unitCostCents, 0),
  };
}

reporting.get<"/reports", { slug: string }>("/reports", async (req, res) => {
  const range = validate(reportFilter, req.query, "Revisá las fechas y la sucursal.");
  const today = dateWindow().today;
  const start = new Date(range.from ?? today);
  const end = new Date(range.to ?? today);
  if (start > end || end.getTime() - start.getTime() > 92 * 86400000) throw new ApiError(400, "Seleccioná un período válido de hasta 93 días.");
  const data = await scoped(res, req.params.slug, (tx, id) => summary(tx, id, range.branch, start, end), { owner: true });
  if (req.query.download === "csv") {
    const csvCell = (value: string | number) => {
      const text = String(value);
      const sanitized = typeof value === "string" && (/^\s*[=+@-]|^[\t\r\n]/).test(text) ? "'" + text : text;
      return `"${sanitized.replaceAll('"', '""')}"`;
    };
    const rows = ["Indicador,Valor", ...reportRows(data).map((pair) => pair.map(csvCell).join(","))];
    res.type("text/csv; charset=utf-8").attachment("reporte-cuadrevo.csv").send("\uFEFF" + rows.join("\r\n"));
    return;
  }
  res.json(data);
});
