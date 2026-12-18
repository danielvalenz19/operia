import type { Inventory, Lot } from "@operia/contracts";
import type { Transaction } from "@operia/database";

const horizonDays = 30;
const pageSize = 25;
const localDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Guatemala" });

export function dateWindow(now = new Date()) {
  const today = localDate.format(now);
  const start = new Date(`${today}T00:00:00Z`);
  const horizon = new Date(start);
  horizon.setUTCDate(horizon.getUTCDate() + horizonDays);
  return { today, start, horizon };
}

export async function readInventory(tx: Transaction, organizationId: string, filter: {
  q?: string;
  branch?: string;
  status: "all" | Lot["status"];
  page: number;
}): Promise<Inventory> {
  const { today, start, horizon } = dateWindow();
  const conditions = {
    all: undefined,
    expired: { lt: start },
    expiring: { gte: start, lte: horizon },
    current: undefined,
  };
  const contains = filter.q
    ? { contains: filter.q.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const }
    : undefined;
  const where = {
    organizationId,
    branchId: filter.branch,
    expiresAt: conditions[filter.status],
    AND: filter.status === "current" ? [{ OR: [{ expiresAt: null }, { expiresAt: { gt: horizon } }] }] : undefined,
    OR: contains ? [
      { code: contains },
      { product: { name: contains } },
      { product: { sku: contains } },
    ] : undefined,
  };

  const [lots, branches, total] = await Promise.all([
    tx.lot.findMany({
      where,
      include: { product: true, branch: true },
      orderBy: [{ expiresAt: "asc" }, { id: "asc" }],
      skip: (filter.page - 1) * pageSize,
      take: pageSize,
    }),
    tx.branch.findMany({ where: { organizationId }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    tx.lot.count({ where }),
  ]);

  return {
    branches, today, total, page: filter.page, pageSize,
    lots: lots.map((lot) => ({
      id: lot.id,
      code: lot.code,
      expiresAt: lot.expiresAt?.toISOString().slice(0, 10) ?? null,
      quantity: lot.quantity,
      quarantined: lot.quarantined,
      product: { id: lot.product.id, sku: lot.product.sku, name: lot.product.name, trackSerialized: lot.product.trackSerialized },
      branch: { id: lot.branch.id, name: lot.branch.name },
      status: lot.expiresAt && lot.expiresAt < start ? "expired" : lot.expiresAt && lot.expiresAt <= horizon ? "expiring" : "current",
    })),
  };
}
