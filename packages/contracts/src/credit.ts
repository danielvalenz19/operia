import { z } from "zod";
import { customerInput } from "./crm";

const money = z.number().int().min(0).max(100_000_000);
const note = z.string().trim().max(180).nullish().transform((value) => value || null);

export const creditCustomerInput = customerInput.extend({
  creditEnabled: z.boolean().default(false),
  creditBlocked: z.boolean().default(false),
  creditLimitCents: money.default(0),
  creditTermsDays: z.number().int().min(0).max(365).default(0),
  creditNotes: note,
});

export const creditTermsInput = z.object({
  id: z.uuid(),
  customerId: z.uuid(),
  creditEnabled: z.boolean(),
  creditBlocked: z.boolean(),
  creditLimitCents: money,
  creditTermsDays: z.number().int().min(0).max(365),
  creditNotes: note,
});

export const creditQuery = z.object({
  branch: z.uuid().optional(),
  customerId: z.uuid().optional(),
  q: z.string().trim().max(100).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});

export const creditPaymentInput = z.object({
  id: z.uuid(),
  customerId: z.uuid(),
  branchId: z.uuid(),
  amountCents: money.min(1),
  method: z.enum(["CASH", "CARD", "TRANSFER"]).default("CASH"),
  reference: note,
  cashShiftId: z.uuid().optional(),
  allocations: z.array(z.object({ obligationId: z.uuid(), amountCents: money.min(1) })).max(100).optional(),
}).refine((payment) => payment.method === "CASH" || !!payment.reference, "Ingresá la referencia del pago.")
  .refine((payment) => payment.method !== "CASH" || !!payment.cashShiftId, "Elegí una caja abierta para registrar el efectivo.");

export type CreditCustomer = {
  id: string; name: string; kind: "PERSON" | "COMPANY"; legalName: string | null; taxId: string | null;
  email: string | null; phone: string | null; creditEnabled: boolean; creditBlocked: boolean;
  creditLimitCents: number; creditTermsDays: number; creditNotes: string | null;
  balanceCents: number; overdueCents: number; oldestDueOn: string | null; availableCents: number;
};

export type CreditRecord = {
  id: string; source: "RETAIL_SALE" | "FUEL_DISPATCH"; sourceId: string; sourceLabel: string;
  amountCents: number; settledCents: number; balanceCents: number; issuedOn: string; dueOn: string;
  status: "OPEN" | "PARTIAL" | "PAID"; customer: { id: string; name: string }; branch: { id: string; name: string };
};

export type CreditOverview = {
  from: string; to: string; totalPendingCents: number; overdueCents: number; currentCents: number;
  collectionsCents: number; totalAvailableCents: number; aging: { currentCents: number; days1To30Cents: number; days31To60Cents: number;
    days61To90Cents: number; daysOver90Cents: number };
  total: number; page: number; pageSize: number;
  customers: CreditCustomer[];
};

export type CreditStatement = {
  customer: CreditCustomer;
  balanceCents: number;
  obligations: CreditRecord[];
  payments: { id: string; amountCents: number; method: string; reference: string | null; createdAt: string;
    applications: { obligationId: string; amountCents: number; sourceLabel: string }[] }[];
};
