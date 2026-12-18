import { z } from "zod";

const optText = (max: number) => z.string().trim().max(max).nullish().transform((text) => text || null);
const moneyValue = z.number().int().min(0).max(100000000);
const units = z.number().int().min(1).max(1000000);
export const catalogInput = z.object({
  sku: z.string().trim().toUpperCase().min(1).max(64),
  name: z.string().trim().min(2).max(160),
  baseUnit: z.string().trim().min(1).max(40).default("Unidad"),
  category: optText(80),
  brand: optText(80),
  description: z.string().trim().max(500).nullable().optional(),
  model: z.string().trim().max(80).nullable().optional(),
  activeIngredient: optText(100),
  priceCents: moneyValue.default(0),
  minimumStock: units.or(z.literal(0)).default(0),
  trackLots: z.boolean().default(true),
  trackSerialized: z.boolean().default(false),
  active: z.boolean().default(true),
  restricted: z.boolean().default(false),
});

export const catalogRowInput = catalogInput.extend({
  opening: z.object({ quantity: units, costCents: moneyValue, code: optText(64), expiry: z.iso.date().nullish() }).optional(),
}).refine((value) => !value.opening || !value.trackLots || !!(value.opening.code && value.opening.expiry), "Indicá el lote y vencimiento para el stock inicial.");

export const catalogImportInput = z.object({
  id: z.uuid(),
  branchId: z.uuid().optional(),
  rows: z.array(z.unknown()).min(1).max(100),
});

export const presentationInput = z.object({
  productId: z.uuid(),
  name: z.string().trim().min(1).max(64),
  barcode: optText(64),
  baseUnits: units,
  priceCents: moneyValue.min(1),
});

export const variantInput = z.object({
  code: z.string().trim().toUpperCase().min(1).max(64),
  name: z.string().trim().min(1).max(80),
  barcode: optText(64),
  attributes: z.record(z.string().trim().min(1).max(40), z.string().trim().min(1).max(80)).refine((value) => Object.keys(value).length > 0, "Indicá al menos un atributo."),
  priceCents: moneyValue.nullish().transform((value) => value ?? null),
  unitCostCents: moneyValue.nullish().transform((value) => value ?? null),
  active: z.boolean().default(true),
});

export const supplierInput = z.object({
  name: z.string().trim().min(2).max(120),
  taxId: optText(22),
  contact: optText(120),
  terms: optText(200),
  kind: z.enum(["PERSON", "COMPANY"]).default("COMPANY"),
  paymentDays: z.number().int().min(0).max(365).nullish().transform((value) => value ?? null),
});

const purchaseLine = z.object({
  orderLineId: z.uuid().nullish().transform((id) => id || null),
  productId: z.uuid(),
  quantity: units,
  unitCostCents: moneyValue,
  variantId: z.uuid().nullish().transform((id) => id ?? null),
  lot: optText(64),
  expiresOn: z.iso.date().nullish().transform((date) => date ?? null),
  serializedItems: z.array(z.object({
    serial: z.string().trim().min(1).max(100).nullish().transform((value) => value || null),
    imei: z.string().trim().regex(/^\d{15}$/).nullish().transform((value) => value || null),
    imei2: z.string().trim().regex(/^\d{15}$/).nullish().transform((value) => value || null),
  }).refine((item) => !!(item.serial || item.imei || item.imei2), "Indicá un número de serie o IMEI." )).max(1000000).optional(),
});

export const purchaseInput = z.object({
  id: z.uuid(),
  orderId: z.uuid().nullish().transform((id) => id || null),
  branchId: z.uuid(),
  supplierId: z.uuid(),
  document: z.string().trim().min(1).max(80),
  items: z.array(purchaseLine).min(1).max(30),
});

const reasonText = z.string().trim().min(3).max(180);
export const adjustInput = z.object({
  id: z.uuid(),
  lotId: z.uuid(),
  counted: units.or(z.literal(0)),
  quarantined: z.boolean(),
  reason: reasonText,
});

export const transferInput = z.object({
  id: z.uuid(),
  lotId: z.uuid(),
  destinationId: z.uuid(),
  quantity: units,
  serializedItemIds: z.array(z.uuid()).max(1000000).optional(),
  reason: reasonText,
});

export const purchaseReturnInput = z.object({
  id: z.uuid(), itemId: z.uuid(), quantity: units, reason: reasonText,
  serializedItemIds: z.array(z.uuid()).max(1000000).optional(),
});
export const registerKinds = ["RETAIL", "FUEL"] as const;
export type RegisterKind = (typeof registerKinds)[number];
export const cashFilter = z.object({ branch: z.uuid(), register: z.uuid().optional(), kind: z.enum(registerKinds).default("RETAIL") });
export const cashRegisterInput = z.object({ id: z.uuid(), branchId: z.uuid(), kind: z.enum(registerKinds), name: z.string().trim().min(2).max(60) });
export const openShiftInput = z.object({ id: z.uuid(), branchId: z.uuid(), registerId: z.uuid().optional(), openingCents: moneyValue });
export type RegisterChoice = { id: string; name: string; isDefault: boolean; openShiftId: string | null };
export const closeShiftInput = z.object({ id: z.uuid(), shiftId: z.uuid(), countedCents: moneyValue, reason: optText(180) });
export const cashEntryInput = z.object({ id: z.uuid(), shiftId: z.uuid(), kind: z.enum(["IN", "OUT"]), amountCents: moneyValue.min(1), reason: reasonText });
export const saleInput = z.object({
  id: z.uuid(),
  branchId: z.uuid(),
  shiftId: z.uuid(),
  quoteId: z.uuid().optional(),
  customerId: z.uuid().optional(),
  creditCents: moneyValue.default(0),
  dueOn: z.iso.date().optional(),
  items: z.array(z.object({
    productId: z.uuid(),
    variantId: z.uuid().nullish().transform((id) => id ?? null),
    presentationId: z.uuid().nullish().transform((id) => id ?? null),
    serializedItemId: z.uuid().nullish().transform((id) => id ?? null),
    quantity: z.number().int().min(1).max(999),
    expectedCents: moneyValue.min(1),
  })).min(1).max(30),
  payments: z.array(z.object({
    method: z.enum(["CASH", "CARD", "TRANSFER"]),
    amountCents: moneyValue.min(1),
    reference: optText(80),
  }).refine((payment) => payment.method === "CASH" || !!payment.reference, "Ingresá la referencia del pago.")).max(3),
  discountCents: moneyValue.default(0),
  discountReason: optText(180),
  tenderedCents: moneyValue.default(0),
}).refine((sale) => !sale.discountCents || !!sale.discountReason, "Explicá el motivo del descuento.")
  .refine((sale) => sale.creditCents === 0 || !!sale.customerId, "Elegí un cliente para vender al crédito.")
  .refine((sale) => sale.payments.length > 0 || sale.creditCents > 0, "Registrá al menos un pago o un saldo al crédito.")
  .refine((sale) => sale.items.reduce((total, item) => total + item.expectedCents * item.quantity, 0) - sale.discountCents
    === sale.payments.reduce((total, payment) => total + payment.amountCents, 0) + sale.creditCents,
  "Los pagos y el saldo al crédito deben cubrir el total de la venta.");

export const retailReturnInput = z.object({
  id: z.uuid(), saleId: z.uuid(), shiftId: z.uuid(), reason: reasonText,
  items: z.array(z.object({ lineId: z.uuid(), quantity: z.number().int().min(1).max(999) })).min(1).max(30).optional(),
});
export const operationPage = z.coerce.number().int().min(1).max(10000).default(1);

export type CatalogProduct = z.output<typeof catalogInput> & {
  id: string;
  available: number;
  presentations: { id: string; name: string; barcode: string | null; baseUnits: number; priceCents: number }[];
  variants: { id: string; code: string; sku: string; name: string; barcode: string | null; attributes: Record<string, string>;
    priceCents: number | null; unitCostCents: number | null; active: boolean; available: number }[];
};
export type CatalogPage = { products: CatalogProduct[]; total: number; page: number; pageSize: number };
export type ImportIssue = { row: number; message: string };
export type ImportPreview = { valid: number; issues: ImportIssue[] };
export type Supplier = z.output<typeof supplierInput> & { id: string };
export type Purchase = {
  id: string; document: string; businessDate: string; branch: { name: string }; supplier: { name: string };
  items: { id: string; productName: string; sku: string; unitCostCents: number; quantity: number; returned: number; lot: { code: string };
    serializedItems: { id: string; serial: string | null; imei: string | null; imei2: string | null; status: string }[] }[];
};
export type SerializedInventoryPage = {
  items: { id: string; productId: string; productName: string; sku: string; variantId: string | null; variantName: string | null;
    variantPriceCents: number | null; serial: string | null; imei: string | null; imei2: string | null; unitCostCents: number | null; status: string }[];
  total: number; page: number; pageSize: number;
};
export type KardexMovement = {
  id: string; kind: string; quantity: number; reason: string | null; createdAt: string;
  actor: { name: string }; lot: { code: string; product: { name: string; sku: string }; branch: { name: string } };
};
export type CashOverview = {
  registerId: string;
  registers: RegisterChoice[];
  current: { id: string; openingCents: number; openedAt: string; expectedCents: number } | null;
  movements: { id: string; kind: string; amountCents: number; reason: string; createdAt: string }[];
  history: { id: string; openedAt: string; closedAt: string | null; expectedCents: number | null; countedCents: number | null; closingNote: string | null }[];
};
export type Ticket = {
  brand?: { displayName: string; logoData: string | null } | null;
  id: string; number: string; branch: { name: string }; createdAt: string; totalCents: number; discountCents: number;
  creditCents: number; tenderedCents: number; changeCents: number; returned: boolean; returnedCents: number;
  items: { id: string; sku: string; productName: string; unitName: string; quantity: number; returned: number; unitPriceCents: number; serializedItem: { serial: string | null; imei: string | null; imei2: string | null } | null }[];
  payments: { id: string; method: "CASH" | "CARD" | "TRANSFER"; amountCents: number; reference: string | null }[];
};

export const orderInput = z.object({
  id: z.uuid(), branchId: z.uuid(), supplierId: z.uuid(),
  document: z.string().trim().min(1).max(80),
  expectedOn: z.iso.date().nullish().transform((date) => date || null),
  items: z.array(z.object({ productId: z.uuid(), variantId: z.uuid().nullish().transform((id) => id ?? null), quantity: units, unitCostCents: moneyValue, taxCents: moneyValue.default(0) })).min(1).max(30),
});
export const orderStateInput = z.object({ action: z.enum(["APPROVE", "SEND", "CANCEL"]) });
export type PurchaseOrder = {
  id: string; branchId: string; supplierId: string; branch: { name: string }; supplier: { name: string }; document: string; expectedOn: string | null;
  state: "DRAFT" | "APPROVED" | "SENT" | "PARTIALLY_RECEIVED" | "RECEIVED" | "CANCELLED";
  lines: { id: string; productId: string; variantId: string | null; sku: string; productName: string; planned: number; received: number; unitCostCents: number; taxCents: number;
    product: { trackLots: boolean; trackSerialized: boolean }; variant: { id: string; sku: string | null; code: string; name: string } | null }[];
};

export const receiveTransferInput = z.object({
  id: z.uuid(), transferId: z.uuid(), received: units.or(z.literal(0)), note: optText(180), serializedItemIds: z.array(z.uuid()).max(1000000).optional(),
});
export const cancelTransferInput = z.object({ id: z.uuid(), transferId: z.uuid(), reason: reasonText });
export type StockTransfer = {
  id: string; quantity: number; received: number | null; reason: string; receivingNote: string | null;
  status: "IN_TRANSIT" | "RECEIVED" | "DISCREPANCY" | "CANCELLED"; dispatchedAt: string; receivedAt: string | null;
  destination: { name: string }; source: { code: string; branch: { id: string; name: string }; product: { id: string; name: string; sku: string; trackSerialized: boolean } };
  serializedItems: { id: string; serial: string | null; imei: string | null; imei2: string | null; status: string }[];
};
export type Activity = { id: string; kind: string; title: string; description: string | null; createdAt: string; read: boolean };

export const receiptEmailInput = z.object({
  id: z.uuid(),
  email: z.email().max(254).transform((email) => email.toLowerCase()),
});

export type ReceiptEmailStatus = {
  id: string;
  recipient: string;
  state: "QUEUED" | "SENDING" | "SENT" | "REVIEW";
  sentAt: string | null;
};
