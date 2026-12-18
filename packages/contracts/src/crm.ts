import { z } from "zod";

export const opportunityStages = ["NEW", "FOLLOW_UP", "CLOSED", "LOST"] as const;
export const opportunityLabels = { NEW: "Nueva", FOLLOW_UP: "En seguimiento", CLOSED: "Cerrada", LOST: "Perdida" } as const;
export const customerInput = z.object({
  id: z.uuid(),
  name: z.string().trim().min(2).max(120),
  kind: z.enum(["PERSON", "COMPANY"]).optional(),
  legalName: z.string().trim().max(140).nullable().transform((value) => value || null).optional(),
  taxId: z.string().trim().max(22).nullable().transform((value) => value || null).optional(),
  email: z.string().trim().max(254).pipe(z.email().or(z.literal(""))).transform((email) => email.toLowerCase() || null),
  phone: z.string().trim()
    .transform((phone) => phone.replace(/[\s()-]/g, ""))
    .pipe(z.string().regex(/^(?:|\d{8}|\+[1-9]\d{7,14})$/))
    .transform((phone) => phone.length === 8 ? `+502${phone}` : phone || null),
});
export const opportunityInput = z.object({
  id: z.uuid(),
  customerId: z.uuid(),
  title: z.string().trim().min(3).max(140),
});
export const opportunityStageInput = z.object({
  id: z.uuid(), opportunityId: z.uuid(), version: z.number().int().positive(), stage: z.enum(opportunityStages),
});
export const crmQuery = z.object({
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});

export type Customer = { id: string; name: string; email: string | null; phone: string | null; kind: "PERSON" | "COMPANY"; legalName: string | null; taxId: string | null };
export type Opportunity = {
  id: string; title: string; stage: (typeof opportunityStages)[number]; version: number;
  updatedAt: string; customer: Pick<Customer, "id" | "name">;
};
