import { z } from "zod";
import { industries } from "./core";

const optional = (limit: number) => z.string().trim().max(limit).nullish().transform((value) => value || null);

export const profileInput = z.object({
  legalName: optional(140),
  taxId: optional(24),
  sector: z.enum([...industries, "RETAIL"]),
  certifier: z.enum(["INFILE", "DIGIFACT"]).nullish().transform((value) => value ?? null),
  requestedPlan: z.enum(["COMMERCIAL", "CONNECT", "INTELLIGENCE"]),
});

export const invitationInput = z.object({ email: z.email().trim().toLowerCase(), role: z.enum(["STOCK_MANAGER", "CASHIER"]).default("STOCK_MANAGER") });
export const invitationToken = z.object({ token: z.string().regex(/^[a-zA-Z0-9_-]{43}$/) });
export const supportInput = z.object({
  id: z.uuid(),
  subject: z.string().trim().min(5).max(120),
  description: z.string().trim().min(10).max(1200),
  priority: z.enum(["NORMAL", "HIGH", "CRITICAL"]),
});
export const reportFilter = z.object({ from: z.iso.date().optional(), to: z.iso.date().optional(), branch: z.uuid() });

export type Profile = z.output<typeof profileInput>;
export type Invitation = { id: string; email: string; role: string; expiresAt: string; acceptedAt: string | null };
export const supportStatuses = ["OPEN", "IN_PROGRESS", "RESOLVED"] as const;
export const supportStatusLabels = { OPEN: "Registrada", IN_PROGRESS: "En atención", RESOLVED: "Resuelta" } as const;
export type SupportStatus = (typeof supportStatuses)[number];
export const triageInput = z.object({
  code: z.string().regex(/^\d{6}$/), organizationId: z.uuid(), ticketId: z.uuid(),
  expected: z.enum(supportStatuses), next: z.enum(supportStatuses),
});
export type SupportRequest = z.output<typeof supportInput> & { status: SupportStatus; createdAt: string };
export type Report = {
  from: string; to: string; branchName: string; sales: number; soldCents: number; returnedCents: number;
  netCents: number; cashSalesCents: number; electronicCents: number; stockUnits: number; stockLow: number;
  creditSalesCents: number; collectionsCents: number; expensesCents: number; cashExpensesCents: number; nonCashExpensesCents: number;
  grossMarginCents: number | null; expiringLots: number; expiredLots: number; purchaseCents: number; costCents: number; uncostedUnits: number;
};

export const fiscalPrepareInput = z.object({
  saleId: z.uuid(), recipient: z.string().trim().min(2).max(140), recipientId: z.string().trim().toUpperCase().regex(/^(CF|[0-9]{3,14}-?[0-9K]?)$/),
});
export const planOptions = [
  { id: "COMMERCIAL", title: "Comercial", cents: 30000 },
  { id: "CONNECT", title: "Connect", cents: 45000 },
  { id: "INTELLIGENCE", title: "Intelligence", cents: 60000 },
] as const;

export type IntegrationOverview = {
  fiscalReady: boolean;
  billingReady: boolean;
  fiscal: { status: string; checkedAt: string } | null;
  billing: { state: string; plan: string; amountCents: number; checkoutUrl: string | null; checkedAt: string | null;
    subscriptionId: string | null; subscriptionStatus: string | null; subscriptionCheckedAt: string | null;
    currentPeriodEnd: string | null; nextPaymentAttemptAt: string | null; scheduledEnd: string | null;
  } | null;
  preparations: { saleId: string; recipient: string; provider: string; createdAt: string; sale: { number: string; totalCents: number } }[];
};

export function reportRows(data: Report): [string, string | number][] {
  return [
    ["Sucursal", data.branchName], ["Desde", data.from], ["Hasta", data.to],
    ["Ventas confirmadas", data.sales], ["Importe de ventas (Q)", data.soldCents / 100],
    ["Devoluciones (Q)", data.returnedCents / 100], ["Ventas netas (Q)", data.netCents / 100],
    ["Efectivo en ventas (Q)", data.cashSalesCents / 100], ["Pagos electrónicos (Q)", data.electronicCents / 100],
    ["Ventas a crédito (Q)", data.creditSalesCents / 100], ["Abonos recibidos (Q)", data.collectionsCents / 100],
    ["Gastos registrados (Q)", data.expensesCents / 100], ["Gastos en efectivo (Q)", data.cashExpensesCents / 100],
    ["Gastos no pagados en efectivo (Q)", data.nonCashExpensesCents / 100],
    ["Margen bruto (Q)", data.grossMarginCents === null ? "Incompleto por costos faltantes" : data.grossMarginCents / 100],
    ["Recepciones (Q)", data.purchaseCents / 100], ["Costo registrado de ventas (Q)", data.costCents / 100],
    ["Unidades sin costo", data.uncostedUnits], ["Unidades vendibles al consultar", data.stockUnits],
    ["Productos bajo mínimo al consultar", data.stockLow], ["Lotes por vencer al consultar", data.expiringLots],
    ["Lotes vencidos al consultar", data.expiredLots],
  ];
}

export const assistantInput = z.object({ id: z.uuid(), branchId: z.uuid(), question: z.string().trim().min(3).max(400) });
export type AssistantReply = { text: string; sources: { name: string; sku: string; priceCents: number; available: number }[] };
