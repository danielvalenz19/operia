import type { AnalyticsGroup, AnalyticsQuery, AnalyticsResult, SalesMeasures } from "@operia/contracts";
import type { Transaction } from "@operia/database";
import { dateWindow } from "../inventory";
import { ApiError } from "../workspace";
import { dateOnly, requireBranch } from "./context";

const dayMs = 86_400_000;
const shift = (date: string, days: number) => dateOnly(new Date(Date.parse(date) + days * dayMs));
const midnight = (date: string) => new Date(date + "T00:00:00-06:00");
const previousYear = (date: string) => {
  const year = Number(date.slice(0, 4)) - 1;
  const candidate = String(year).padStart(4, "0") + date.slice(4);
  const parsed = new Date(candidate);
  return dateOnly(parsed) === candidate ? candidate : dateOnly(new Date(parsed.getTime() - dayMs));
};

export function analyticsPeriods(input: AnalyticsQuery) {
  const span = (Date.parse(input.to) - Date.parse(input.from)) / dayMs + 1;
  if (span < 1 || span > 366 || input.from < "1900-01-02" || input.to > "9998-12-31") {
    throw new ApiError(400, "Elegí un período de hasta 366 días.");
  }
  if (input.comparison === "none") return null;
  if (input.comparison === "previous") return { from: shift(input.from, -span), to: shift(input.from, -1) };
  if (input.comparison === "year") return { from: previousYear(input.from), to: previousYear(input.to) };
  const { compareFrom: from, compareTo: to } = input;
  if (!from || !to || from > to || Date.parse(to) - Date.parse(from) >= 366 * dayMs || from < "1900-01-01" || to > "9998-12-31") {
    throw new ApiError(400, "Elegí fechas válidas para el período de comparación.");
  }
  return { from, to };
}

type Measures = Omit<SalesMeasures, "retailMarginCents" | "ticketCents">;
type SalesRow = { dimension: "total" | AnalyticsGroup["dimension"]; label: string; metrics: Measures };
async function salesRollup(tx: Transaction, org: string, branches: string, from: string, to: string, pos: boolean, fuel: boolean, group: boolean) {
  const rows = await tx.$queryRaw<SalesRow[]>`
    SELECT * FROM operia_analytics_sales(
      ${org}::uuid,${branches},${from}::date,${to}::date,${pos},${fuel},${group}
    )
  `;
  const total = rows.find((row) => row.dimension === "total")?.metrics ?? {
    grossCents: 0, netCents: 0, returnsCents: 0, creditCents: 0, fuelMilliGallons: 0, transactions: 0,
    retailNetCents: 0, retailKnownCostCents: 0, retailMissingCost: 0, discountsCents: 0,
  };
  const sales: SalesMeasures = { ...total,
    ticketCents: total.transactions ? Math.round((total.grossCents - total.discountsCents) / total.transactions) : null,
    retailMarginCents: !pos || total.retailMissingCost ? null : total.retailNetCents - total.retailKnownCostCents,
  };
  const groups: AnalyticsGroup[] = rows.flatMap((row) => row.dimension === "total" ? [] : [{
    dimension: row.dimension, label: row.label,
    values: { netCents: row.metrics.netCents, grossCents: row.metrics.grossCents, returnsCents: row.metrics.returnsCents,
      creditCents: row.metrics.creditCents, fuelMilliGallons: row.metrics.fuelMilliGallons, transactions: row.metrics.transactions },
  }]);
  return { sales, groups };
}

async function retailRankings(tx: Transaction, org: string, branches: string, from: string, to: string) {
  return tx.$queryRaw<AnalyticsResult["rankings"]>`
    SELECT * FROM operia_analytics_rankings(${org}::uuid,${branches},${from}::date,${to}::date)
  `;
}

async function portfolioAt(tx: Transaction, org: string, branches: string, to: string, retail: boolean, fuel: boolean) {
  const cut = midnight(shift(to, 1));
  const rows = await tx.$queryRaw<{ name: string; balanceCents: number; overdueCents: number; total: number; overdue: number }[]>`
    WITH obligations AS (
      SELECT o.* FROM "CreditObligation" o WHERE o."organizationId" = ${org}::uuid
        AND o."branchId" = ANY(string_to_array(${branches}, ',')::uuid[]) AND o."issuedOn" <= ${to}::date
        AND ((o.source = 'RETAIL_SALE' AND ${retail}::boolean) OR (o.source = 'FUEL_DISPATCH' AND ${fuel}::boolean))
    ), balances AS (
      SELECT o."customerId", o."dueOn", GREATEST(0, o."amountCents" + COALESCE((
        SELECT SUM(r."creditAdjustedCents") FROM "RetailReturn" r
        WHERE r."organizationId" = o."organizationId" AND r."saleId" = o."saleId" AND r."createdAt" >= ${cut}::timestamp
      ),0) - COALESCE((
        SELECT SUM(a."amountCents") FROM "CreditApplication" a
        JOIN "CreditPayment" p ON p."organizationId" = a."organizationId" AND p.id = a."paymentId"
        WHERE a."organizationId" = o."organizationId" AND a."obligationId" = o.id AND p."createdAt" < ${cut}::timestamp
      ),0)) AS balance FROM obligations o
    ), debtors AS (
      SELECT c.name, SUM(b.balance) AS balance, COALESCE(SUM(b.balance) FILTER (WHERE b."dueOn" < ${to}::date),0) AS overdue
      FROM balances b JOIN "Customer" c ON c."organizationId" = ${org}::uuid AND c.id = b."customerId"
      WHERE b.balance > 0 GROUP BY c.id,c.name
    )
    SELECT name, balance::float8 AS "balanceCents", overdue::float8 AS "overdueCents",
      (SUM(balance) OVER ())::float8 AS total, (SUM(overdue) OVER ())::float8 AS overdue
    FROM debtors ORDER BY balance DESC,name LIMIT 10
  `;
  return { outstandingCents: rows[0]?.total ?? 0, overdueCents: rows[0]?.overdue ?? 0,
    topDebtors: rows.map(({ name, balanceCents }) => ({ name, balanceCents })) };
}

async function stockNow(tx: Transaction, org: string, branches: string) {
  const { today } = dateWindow();
  const [stock] = await tx.$queryRaw<AnalyticsResult["stock"][]>`
    WITH lots AS (
      SELECT l.*, p."trackSerialized" FROM "Lot" l
      JOIN "Product" p ON p."organizationId" = l."organizationId" AND p.id = l."productId"
      WHERE l."organizationId" = ${org}::uuid AND l."branchId" = ANY(string_to_array(${branches}, ',')::uuid[])
    ), sellable AS (
      SELECT * FROM lots WHERE quantity > 0 AND NOT quarantined AND ("expiresAt" IS NULL OR "expiresAt" >= ${today}::date)
    ), serial AS (
      SELECT i.* FROM "SerializedItem" i JOIN sellable l ON l."organizationId" = i."organizationId" AND l.id = i."lotId"
      WHERE l."trackSerialized" AND i.status = 'AVAILABLE'
    ), qty AS (
      SELECT "productId", SUM(quantity) AS n FROM (
        SELECT "productId", quantity FROM sellable WHERE NOT "trackSerialized"
        UNION ALL SELECT "productId", 1 FROM serial
      ) q GROUP BY "productId"
    )
    SELECT
      (COALESCE((SELECT SUM(quantity::bigint * "unitCostCents") FROM sellable WHERE NOT "trackSerialized"),0)
        + COALESCE((SELECT SUM("unitCostCents") FROM serial),0))::float8 AS "knownValueCents",
      (COALESCE((SELECT SUM(quantity) FROM sellable WHERE NOT "trackSerialized" AND "unitCostCents" IS NULL),0)
        + (SELECT COUNT(*) FROM serial WHERE "unitCostCents" IS NULL))::int AS "missingCost",
      (SELECT COUNT(*) FROM "Product" p LEFT JOIN qty q ON q."productId" = p.id
        WHERE p."organizationId" = ${org}::uuid AND p.active AND COALESCE(q.n,0) < p."minimumStock")::int AS low,
      (SELECT COUNT(*) FROM "Product" p LEFT JOIN qty q ON q."productId" = p.id
        WHERE p."organizationId" = ${org}::uuid AND p.active AND q.n IS NULL)::int AS out,
      (SELECT COUNT(*) FROM sellable WHERE "expiresAt" <= ${today}::date + 30)::int AS expiring,
      (SELECT COUNT(*) FROM lots WHERE quantity > 0 AND "expiresAt" < ${today}::date)::int AS expired,
      (SELECT COUNT(*) FROM serial)::int AS serialized
  `;
  return stock;
}

export async function readAnalytics(tx: Transaction, org: string, input: AnalyticsQuery, options: { fuel: boolean; credit: boolean }): Promise<AnalyticsResult> {
  const prior = analyticsPeriods(input);
  const branches = input.branches.length
    ? await Promise.all([...new Set(input.branches)].map((id) => requireBranch(tx, org, id)))
    : await tx.branch.findMany({ where: { organizationId: org }, select: { id: true, name: true }, orderBy: { name: "asc" } });
  const ids = branches.map((branch) => branch.id).join(",");
  if (input.channel === "fuel" && !options.fuel) throw new ApiError(403, "Gasolineras no está habilitado para esta empresa.");
  const retail = input.channel !== "fuel", fuel = input.channel !== "retail" && options.fuel;
  const { sales, groups } = await salesRollup(tx, org, ids, input.from, input.to, retail, fuel, true);
  const comparison = prior ? { ...prior, sales: (await salesRollup(tx, org, ids, prior.from, prior.to, retail, fuel, false)).sales } : null;
  const start = midnight(input.from), end = midnight(shift(input.to, 1));
  const channel = input.channel;
  const [flows] = await tx.$queryRaw<{ collectionsCents: number; expensesCents: number; closed: number; differences: number; differenceCents: number }[]>`
    WITH scoped_shifts AS (
      SELECT s."countedCents" - s."expectedCents" AS difference FROM "CashShift" s
      JOIN "CashRegister" reg ON reg."organizationId" = s."organizationId" AND reg."branchId" = s."branchId" AND reg.id = s."registerId"
      WHERE s."organizationId" = ${org}::uuid AND s."branchId" = ANY(string_to_array(${ids}, ',')::uuid[])
        AND s."closedAt" >= ${start}::timestamp AND s."closedAt" < ${end}::timestamp
        AND ((reg.kind = 'RETAIL' AND ${retail}::boolean) OR (reg.kind = 'FUEL' AND ${fuel}::boolean))
    )
    SELECT COALESCE((SELECT SUM("amountCents") FROM "CreditPayment"
      WHERE "organizationId" = ${org}::uuid AND "branchId" = ANY(string_to_array(${ids}, ',')::uuid[])
        AND "createdAt" >= ${start}::timestamp AND "createdAt" < ${end}::timestamp),0)::float8 AS "collectionsCents",
      COALESCE((SELECT SUM("amountCents") FROM "OperationalExpense"
        WHERE "organizationId" = ${org}::uuid AND "branchId" = ANY(string_to_array(${ids}, ',')::uuid[])
          AND "businessDate" BETWEEN ${input.from}::date AND ${input.to}::date),0)::float8 AS "expensesCents",
      COUNT(*)::int AS closed, COUNT(*) FILTER (WHERE difference <> 0)::int AS differences,
      COALESCE(SUM(difference),0)::float8 AS "differenceCents"
    FROM scoped_shifts
  `;
  const previous = comparison?.sales.netCents ?? 0;
  return { from: input.from, to: input.to, channel, branches, generatedAt: new Date().toISOString(),
    sales, groups, comparison, netGrowthPercent: previous > 0 ? (sales.netCents - previous) / previous * 100 : null,
    rankings: retail ? await retailRankings(tx, org, ids, input.from, input.to) : [],
    portfolio: options.credit ? await portfolioAt(tx, org, ids, input.to, retail, fuel) : null,
    stock: await stockNow(tx, org, ids),
    collectionsCents: options.credit && channel === "all" ? flows.collectionsCents : null,
    expensesCents: flows.expensesCents,
    cash: { closed: flows.closed, differences: flows.differences, differenceCents: flows.differenceCents },
  };
}
