import { z } from "zod";

const shortText = z.string().trim().min(1).max(160);
const evidence = z.string().trim().min(1).max(1000);
const nit = z.string().trim().toUpperCase().transform((value) => value.replaceAll("-", ""))
  .pipe(z.string().regex(/^\d{3,11}[\dK]$/));

export const fiscalSetupInput = z.strictObject({
  branchId: z.uuid(), taxId: nit, legalName: shortText, tradeName: shortText,
  establishment: z.string().trim().regex(/^\d{1,5}$/), address: shortText, postalCode: z.string().trim().regex(/^\d{5}$/),
  municipality: shortText, department: shortText, username: z.string().trim().regex(/^[\w.-]{1,64}$/),
  password: z.string().min(1).max(512),
});

export const fiscalDocumentInput = z.strictObject({
  saleId: z.uuid(), recipient: shortText, recipientId: nit,
  recipientAddress: shortText, postalCode: z.string().trim().regex(/^\d{5}$/),
  municipality: shortText, department: shortText,
  confirmedGeneralVat: z.literal(true),
});

export const quoteInput = z.strictObject({
  id: z.uuid(), customerId: z.uuid(), opportunityId: z.uuid().optional(), branchId: z.uuid(), validThrough: z.iso.date(),
  discountCents: z.number().int().min(0).max(10_000_000).default(0),
  discountReason: shortText.optional(),
  lines: z.array(z.strictObject({ productId: z.uuid(), variantId: z.uuid().optional(),
    quantity: z.number().int().min(1).max(999) })).min(1).max(30),
});
export const quoteAction = z.strictObject({
  version: z.number().int().positive(), action: z.enum(["ISSUE", "ACCEPT", "REJECT", "CANCEL", "SHARE", "REVOKE_LINK"]),
  approveDiscount: z.boolean().optional(), evidence: evidence.optional(),
});

export const crmActivityInput = z.strictObject({
  id: z.uuid(), kind: z.enum(["NOTE", "CALL", "MEETING", "TASK"]), title: evidence, dueAt: z.iso.datetime().optional(),
});

export const whatsappChannelInput = z.strictObject({
  wabaId: z.string().regex(/^\d{5,30}$/), phoneNumberId: z.string().regex(/^\d{5,30}$/),
  token: z.string().min(16).max(2048).regex(/^[A-Za-z0-9._|~-]+$/),
});
export const whatsappMessageInput = z.strictObject({
  id: z.uuid(), text: z.string().trim().min(1).max(3500), kind: z.enum(["TEXT", "NOTE"]),
});
export const whatsappConversationInput = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("ASSIGN"), userId: z.string().min(1).max(128).nullable() }),
  z.strictObject({ action: z.enum(["CLOSE", "REOPEN"]) }),
  z.strictObject({ action: z.literal("CONSENT"), consent: z.enum(["GRANTED", "REVOKED"]), evidence }),
]);
