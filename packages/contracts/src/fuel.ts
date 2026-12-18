import { z } from "zod";
import type { RegisterChoice } from "./operations";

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
  customerId: z.uuid().optional(),
});
const reference = (length: number) => z.string().trim().max(length).nullish().transform((value) => value || null);
export const fuelPaymentMethods = ["CASH", "CARD", "TRANSFER"] as const;
export const fuelPaymentLabels = { CASH: "Efectivo", CARD: "Tarjeta", TRANSFER: "Transferencia" } as const;
export type FuelPaymentMethod = (typeof fuelPaymentMethods)[number];
const fuelVolume = z.number().int().min(1).max(10000000);
export const fuelMovementDay = z.iso.date();
export const fuelClosingFilter = z.object({ branch: z.uuid(), fuel: z.enum(fuels), day: fuelMovementDay });
export const fuelReceiptInput = z.object({
  id: z.uuid(),
  branchId: z.uuid(),
  fuel: z.enum(fuels),
  businessDate: fuelMovementDay,
  milliGallons: fuelVolume,
  totalCostCents: z.number().int().min(0).max(1000000000).nullable(),
  supplier: z.string().trim().min(2).max(100),
  supplierId: z.uuid().optional(),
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
  paymentMethod: z.enum(fuelPaymentMethods).optional(),
  cashShiftId: z.uuid().optional(),
}).refine((value) => (value.type === "CREDIT") === !!value.customerId, "Seleccioná un cliente para la venta a crédito.");
export const fuelPaymentInput = z.object({
  id: z.uuid(),
  dispatchId: z.uuid(),
  amountCents: z.number().int().min(1).max(1000000000),
  reference: reference(80),
  paymentMethod: z.enum(fuelPaymentMethods).optional(),
  cashShiftId: z.uuid().optional(),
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
  paymentMethod: FuelPaymentMethod | null;
  cashShiftId: string | null;
};
export type FuelPayment = { id: string; amountCents: number; reference: string | null; createdAt: string; paymentMethod: FuelPaymentMethod | null; cashShiftId: string | null };
export type FuelMovements = {
  day: string;
  volumes: { fuel: FuelType; received: number; dispensed: number }[];
  receipts: { id: string; fuel: FuelType; milliGallons: number; totalCostCents: number | null; supplier: string; reference: string | null }[];
  hasMoreReceipts: boolean;
  closings: FuelClosing[];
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
  cashRegisters: RegisterChoice[];
  shiftTracking: boolean;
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
  cash: { branchId: string; tracked: boolean; registers: RegisterChoice[] }[];
  dispatches: (FuelDispatch & { payments: FuelPayment[] })[];
};

const fuelReading = z.object({
  name: z.string().trim().min(1).max(50),
  opening: z.number().int().min(0).max(100000000000),
  closing: z.number().int().min(0).max(100000000000),
});

export const fuelReadingGroups = z.object({
  tanks: z.array(fuelReading).min(1).max(20),
  meters: z.array(fuelReading).min(1).max(30),
}).refine(({ meters }) => meters.every((meter) => meter.closing >= meter.opening), "La lectura final del surtidor debe ser igual o mayor que la inicial.")
  .refine(({ tanks, meters }) => [tanks, meters].every((entries) =>
    new Set(entries.map(({ name }) => name.toLocaleLowerCase("es-GT"))).size === entries.length), "Cada tanque y surtidor necesita un identificador distinto.");

export const fuelClosingInput = fuelReadingGroups.safeExtend({
  id: z.uuid(),
  branchId: z.uuid(),
  fuel: z.enum(fuels),
  businessDate: fuelMovementDay,
  previousRevision: z.number().int().min(0),
  received: z.number().int().min(0).max(2147483647),
  dispatched: z.number().int().min(0).max(2147483647),
  reason: reference(300),
});

export type FuelClosingInput = z.infer<typeof fuelClosingInput>;
export type FuelReading = z.infer<typeof fuelReading>;
export type FuelClosing = Pick<FuelClosingInput, "id" | "fuel" | "tanks" | "meters" | "received" | "dispatched" | "reason"> & {
  revision: number;
  createdAt: string;
};

export function closingDifferences({ tanks, meters, received, dispatched }: Pick<FuelClosingInput, "tanks" | "meters" | "received" | "dispatched">) {
  const metered = meters.reduce((sum, meter) => sum + meter.closing - meter.opening, 0);
  const tankOpening = tanks.reduce((sum, tank) => sum + tank.opening, 0);
  const tankClosing = tanks.reduce((sum, tank) => sum + tank.closing, 0);
  const expected = tankOpening + received - metered;
  return { metered, tankClosing, expected, tankDifference: tankClosing - expected, meterDifference: metered - dispatched };
}
