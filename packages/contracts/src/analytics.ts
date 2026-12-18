import { z } from "zod";

const date = z.iso.date();
export const analyticsDimensions = {
  day: "Día", branch: "Sucursal", channel: "Canal", fuel: "Combustible",
} as const;
export const analyticsMetrics = {
  netCents: { label: "Ventas netas", formula: "Importe cobrado o financiado por la venta menos devoluciones.", dataset: "SALES", unit: "GTQ", aggregation: "sum" },
  grossCents: { label: "Ventas brutas", formula: "Importe de venta antes de descuentos y devoluciones.", dataset: "SALES", unit: "GTQ", aggregation: "sum" },
  returnsCents: { label: "Devoluciones", formula: "Monto revertido por fecha de devolución.", dataset: "SALES", unit: "GTQ", aggregation: "sum" },
  creditCents: { label: "Crédito otorgado", formula: "Importe financiado al confirmar la venta.", dataset: "SALES", unit: "GTQ", aggregation: "sum" },
  fuelMilliGallons: { label: "Combustible despachado", formula: "Volumen de despachos confirmados en milésimas de galón.", dataset: "FUEL_DISPATCHES", unit: "mgal", aggregation: "sum" },
  transactions: { label: "Transacciones", formula: "Ventas POS y despachos confirmados.", dataset: "SALES", unit: "count", aggregation: "sum" },
} as const;
export const analyticsMetric = z.enum(Object.keys(analyticsMetrics) as [keyof typeof analyticsMetrics, ...(keyof typeof analyticsMetrics)[]]);
export const analyticsQuery = z.object({
  from: date, to: date,
  branches: z.array(z.uuid()).max(50).default([]),
  channel: z.enum(["all", "retail", "fuel"]).default("all"),
  comparison: z.enum(["none", "previous", "year", "custom"]).default("previous"),
  compareFrom: date.optional(), compareTo: date.optional(),
}).strict();
export type AnalyticsQuery = z.output<typeof analyticsQuery>;
export type SalesMeasures = Record<keyof typeof analyticsMetrics, number> & {
  retailNetCents: number; retailKnownCostCents: number; retailMissingCost: number; retailMarginCents: number | null;
  discountsCents: number; ticketCents: number | null;
};
export type AnalyticsGroup = { dimension: keyof typeof analyticsDimensions; label: string; values: Record<keyof typeof analyticsMetrics, number> };
export type AnalyticsResult = {
  from: string; to: string; branches: { id: string; name: string }[]; channel: AnalyticsQuery["channel"];
  generatedAt: string; sales: SalesMeasures; groups: AnalyticsGroup[];
  comparison: { from: string; to: string; sales: SalesMeasures } | null;
  netGrowthPercent: number | null;
  rankings: { dimension: "product" | "category" | "customer" | "employee" | "variant"; label: string; amountCents: number }[];
  portfolio: { outstandingCents: number; overdueCents: number; topDebtors: { name: string; balanceCents: number }[] } | null;
  stock: { knownValueCents: number; missingCost: number; low: number; out: number; expiring: number; expired: number; serialized: number };
  collectionsCents: number | null; expensesCents: number;
  cash: { closed: number; differences: number; differenceCents: number };
};
export const widgetInput = z.object({
  id: z.uuid(), title: z.string().trim().max(80).default(""),
  metric: analyticsMetric,
  dimension: z.enum(["day", "branch", "channel", "fuel"]),
  view: z.enum(["kpi", "line", "bar", "table"]),
  width: z.enum(["half", "full"]),
}).strict();
export const dashboardInput = z.object({
  id: z.uuid(), name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(280).default(""),
  version: z.number().int().min(0).max(1_000_000),
  archived: z.boolean().default(false), isDefault: z.boolean().default(false),
  widgets: z.array(widgetInput).min(1).max(16),
}).strict().refine((v) => new Set(v.widgets.map((item) => item.id)).size === v.widgets.length && !(v.archived && v.isDefault));
export const dashboardDelete = z.object({ id: z.uuid(), version: z.number().int().positive() }).strict();
export type Dashboard = z.output<typeof dashboardInput>;
export type AnalyticsWidget = z.output<typeof widgetInput>;

export const intelligenceInput = z.object({
  id: z.uuid(), question: z.string().trim().min(3).max(400), query: analyticsQuery,
  tool: z.enum(["sales", "portfolio", "inventory", "cash"]),
}).strict();
export type IntelligenceInput = z.output<typeof intelligenceInput>;
export const intelligenceConfigInput = z.object({ enabled: z.boolean() }).strict();
export type IntelligenceUsage = { enabled: boolean; configured: boolean; limit: number; used: number; pending: number; inputTokens: number; outputTokens: number };

export function analyticsExportRows(result: AnalyticsResult): (string | number)[][] {
  const rows: (string | number)[][] = [
    ["Período", result.from, result.to],
    ["Sucursales", result.branches.map((branch) => branch.name).join(", ")],
    ["Canal", result.channel],
    ["Generado", result.generatedAt],
    ["Indicador", "Unidad", "Valor"],
    ...Object.entries(analyticsMetrics).map(([id, metric]) => [
      metric.label, metric.unit, result.sales[id as keyof typeof analyticsMetrics] / (metric.unit === "GTQ" ? 100 : 1),
    ]),
    ["Costo POS registrado", "GTQ", result.sales.retailKnownCostCents / 100],
    ["Margen bruto POS", "GTQ", result.sales.retailMarginCents === null ? "Incompleto o no aplicable" : result.sales.retailMarginCents / 100],
    ["Gastos registrados", "GTQ", result.expensesCents / 100],
  ];
  if (result.collectionsCents !== null) rows.push(["Abonos recibidos", "GTQ", result.collectionsCents / 100]);
  if (result.portfolio) rows.push(["Cartera al corte", "GTQ", result.portfolio.outstandingCents / 100], ["Cartera vencida al corte", "GTQ", result.portfolio.overdueCents / 100]);
  rows.push(["Dimensión", "Grupo", "Ventas netas (Q)", "Transacciones", "Combustible (milésimas de galón)"]);
  for (const group of result.groups) rows.push([analyticsDimensions[group.dimension], group.label, group.values.netCents / 100, group.values.transactions, group.values.fuelMilliGallons]);
  rows.push(["Ranking POS", "Grupo", "Venta bruta (Q)"]);
  for (const rank of result.rankings) rows.push([rank.dimension, rank.label, rank.amountCents / 100]);
  return rows;
}

export const analyticsScheduleInput = z.object({
  id: z.uuid(), name: z.string().trim().min(2).max(80), frequency: z.enum(["DAILY", "WEEKLY", "MONTHLY", "ONCE"]),
  starts: z.iso.date(), branches: z.array(z.uuid()).max(50).default([]), channel: analyticsQuery.shape.channel,
}).strict();
export type ReportSchedules = {
  schedules: { id: string; name: string; frequency: string; nextAt: string | null; cancelled: boolean }[];
  executions: { id: string; dueAt: string; status: string; attempts: number; schedule: { name: string } }[];
};
