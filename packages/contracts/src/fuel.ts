import { z } from "zod";

export const fuelLabels = { REGULAR: "Regular", SUPERIOR: "Superior", DIESEL: "Diésel" } as const;
export const fuels = ["REGULAR", "SUPERIOR", "DIESEL"] as const;
export type FuelType = (typeof fuels)[number];

export const fuelSettingsInput = z.object({ creditEnabled: z.boolean() });
export const fuelStationInput = z.object({ name: z.string().trim().min(2).max(100) });
export const fuelPriceInput = z.object({
  branchId: z.uuid(),
  fuel: z.enum(fuels),
  effectiveOn: z.iso.date(),
  priceCents: z.number().int().min(1).max(99999),
});
export const fuelCustomerInput = z.object({
  name: z.string().trim().min(2).max(100),
  creditCents: z.number().int().min(1).max(1000000000),
  termsDays: z.number().int().min(0).max(365),
});
const reference = (length: number) => z.string().trim().max(length).nullish().transform((value) => value || null);
const fuelVolume = z.number().int().min(1).max(10000000);
export const fuelMovementDay = z.iso.date();
export const fuelReceiptInput = z.object({
  id: z.uuid(),
  branchId: z.uuid(),
  fuel: z.enum(fuels),
  businessDate: fuelMovementDay,
  milliGallons: fuelVolume,
  totalCostCents: z.number().int().min(0).max(1000000000).nullable(),
  supplier: z.string().trim().min(2).max(100),
  reference: reference(80),
});
export const fuelDispatchInput = z.object({
  id: z.uuid(),
  branchId: z.uuid(),
  fuel: z.enum(fuels),
  expectedPriceId: z.uuid(),
  milliGallons: fuelVolume,
  discountPerGallonCents: z.number().int().min(0).max(99998).default(0),
  plate: reference(20),
  voucher: reference(60),
  type: z.enum(["CASH", "CREDIT"]),
  customerId: z.uuid().optional(),
}).refine((value) => (value.type === "CREDIT") === !!value.customerId, "Seleccioná un cliente para la venta a crédito.");
export const fuelPaymentInput = z.object({
  id: z.uuid(),
  dispatchId: z.uuid(),
  amountCents: z.number().int().min(1).max(1000000000),
  reference: reference(80),
});

export type FuelPrice = { id: string; fuel: FuelType; effectiveOn: string; priceCents: number };
export type FuelCustomer = { id: string; name: string; creditCents: number; termsDays: number };
export type FuelDispatch = {
  id: string;
  fuel: FuelType;
  businessDate: string;
  milliGallons: number;
  unitPriceCents: number;
  discountCents: number;
  totalCents: number;
  outstandingCents: number;
  dueOn: string | null;
  plate: string | null;
  voucher: string | null;
  customer: { id: string; name: string } | null;
  branch: { id: string; name: string };
  type: "CASH" | "CREDIT";
};
export type FuelPayment = { id: string; amountCents: number; reference: string | null; createdAt: string };
export type FuelMovements = {
  day: string;
  volumes: { fuel: FuelType; received: number; dispensed: number }[];
  receipts: { id: string; fuel: FuelType; milliGallons: number; totalCostCents: number | null; supplier: string; reference: string | null }[];
  hasMoreReceipts: boolean;
};
export type FuelOverview = {
  today: string;
  settings: { creditEnabled: boolean } | null;
  branches: { id: string; name: string }[];
  branchId: string | null;
  prices: FuelPrice[];
  history: FuelPrice[];
  hasMorePrices: boolean;
  customers: FuelCustomer[];
  open: FuelDispatch[];
  recent: FuelDispatch[];
  hasMoreDispatches: boolean;
  movements: FuelMovements | null;
};

export function scaledInput(value: FormDataEntryValue | null, places: number) {
  if (typeof value !== "string") return NaN;
  const match = /^(\d{1,10})(?:[.,](\d+))?$/.exec(value.trim());
  if (!match || (match[2]?.length ?? 0) > places) return NaN;
  return Number(match[1]) * 10 ** places + Number((match[2] ?? "").padEnd(places, "0"));
}

export function fuelAmounts(unitPrice: number, milliGallons: number, discountPerGallon: number) {
  const gross = Math.floor((unitPrice * milliGallons + 500) / 1000);
  const discount = Math.floor((discountPerGallon * milliGallons + 500) / 1000);
  return { gross, discount, total: gross - discount };
}

export type FuelStatement = {
  count: number;
  pageSize: number;
  dispatches: (FuelDispatch & { payments: FuelPayment[] })[];
};
