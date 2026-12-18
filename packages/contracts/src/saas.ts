import { z } from "zod";
import { industries } from "./core";

export const planIds = ["COMMERCIAL", "CONNECT", "INTELLIGENCE"] as const;
export type PlanId = (typeof planIds)[number];
export type PlanVersion = { plan: PlanId; version: number; amountCents: number; branchLimit: number | null; publishedAt: string };
const boundedReason = z.string().trim().min(8).max(240);
const otp = z.string().regex(/^\d{6}$/);
const logo = z.string().max(24576).regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/);
export const onboardingInput = z.discriminatedUnion("action", [
  z.object({ action: z.literal("PROFILE"), version: z.number().int().positive(), legalName: z.string().trim().max(140),
    taxId: z.string().trim().max(24), industry: z.enum(industries) }).strict(),
  z.object({ action: z.literal("PREFERENCES"), version: z.number().int().positive(),
    displayName: z.string().trim().max(100), logoData: logo.nullable(),
    capabilities: z.object({ FUEL_MANAGEMENT: z.boolean(), CREDIT_MANAGEMENT: z.boolean(), ANALYTICS: z.boolean(), PURCHASES: z.boolean() }).strict() }).strict(),
  z.object({ action: z.literal("PLAN"), version: z.number().int().positive(), requestedPlan: z.enum(planIds) }).strict(),
  z.object({ action: z.literal("FINISH"), version: z.number().int().positive() }).strict(),
]);
export type Onboarding = {
  step: number; version: number; displayName: string | null; logoData: string | null; completedAt: string | null;
  profile: { legalName: string | null; taxId: string | null; industry: (typeof industries)[number]; requestedPlan: PlanId };
  capabilities: Record<"FUEL_MANAGEMENT" | "CREDIT_MANAGEMENT" | "ANALYTICS" | "PURCHASES", boolean>;
  checklist: { branches: number; registers: number; products: number; invitations: number };
};
export const saasKinds = ["PLAN_CHANGE", "CANCEL", "REACTIVATE", "ADD_ON", "FEL", "WHATSAPP", "IMPLEMENTATION"] as const;
export const saasKindLabels = {
  PLAN_CHANGE: "Cambio de plan", CANCEL: "Cancelación", REACTIVATE: "Reactivación", ADD_ON: "Complemento",
  FEL: "Activación FEL", WHATSAPP: "Activación de WhatsApp", IMPLEMENTATION: "Implementación asistida",
} as const;
export const saasStates = ["OPEN", "IN_REVIEW", "APPROVED", "DECLINED"] as const;
export const saasStateLabels = { OPEN: "Recibida", IN_REVIEW: "En revisión", APPROVED: "Aprobada", DECLINED: "Rechazada" } as const;
export const saasRequestInput = z.object({
  id: z.uuid(), kind: z.enum(saasKinds), target: z.enum(planIds).nullish().transform((value) => value ?? null), reason: boundedReason,
}).strict().refine((value) => (value.kind === "PLAN_CHANGE") === !!value.target);
export type SaasRequest = { id: string; kind: (typeof saasKinds)[number]; target: PlanId | null; state: (typeof saasStates)[number]; createdAt: string; reviewedAt: string | null };
export type SubscriptionPortal = {
  requestedPlan: PlanId; effectivePlan: string; suspended: boolean; plans: PlanVersion[];
  subscription: { plan: PlanId; state: string; amountCents: number; branchLimit: number | null; currentEndsAt: string | null } | null;
  usage: { branches: number; members: number; registers: number; dashboards: number; aiQueries: number; aiTokens: number };
  history: { id: string; plan: PlanId; state: string; amountCents: number; recordedAt: string; currentEndsAt: string | null }[];
  requests: (SaasRequest & { reviewNote: string | null })[];
};
export const consoleReadInput = z.object({
  code: otp, search: z.string().trim().max(100).default(""), state: z.enum(["all", "active", "suspended"]).default("all"),
  page: z.number().int().min(1).max(10000).default(1),
}).strict();
export const consoleTenantInput = z.object({ code: otp, id: z.uuid(), organizationId: z.uuid(), suspended: z.boolean(), reason: boundedReason }).strict();
export const consoleReviewInput = z.object({ code: otp, id: z.uuid(), organizationId: z.uuid(),
  requestId: z.uuid(), next: z.enum(saasStates), expected: z.enum(saasStates), reason: boundedReason,
}).strict();
export const consolePlanInput = z.object({ code: otp, id: z.uuid(), plan: z.enum(planIds), version: z.number().int().positive(),
  amountCents: z.number().int().min(1).max(10_000_000), branchLimit: z.number().int().min(1).max(10000).nullable(), reason: boundedReason,
}).strict();
export type ConsoleRole = "ADMIN" | "SUPPORT" | "BILLING";
export type ConsoleData = {
  organizations: { id: string; name: string; slug: string; owner: string; createdAt: string; industry: string; requestedPlan: string | null;
    plan: string | null; subscriptionState: string | null; recurringCents: number | null; suspended: boolean; onboardingCompletedAt: string | null;
    members: number; branches: number }[];
  total: number;
  summary: { registered: number; suspended: number; paid: number; mrrCents: number; openTickets: number; pendingRequests: number };
  requests: (SaasRequest & { organization: string; organizationId: string })[];
  plans: PlanVersion[];
};

export const demoLeadInput = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email().trim().toLowerCase().max(254),
  industry: z.enum(industries),
  consent: z.literal(true),
}).strict();
export type ConsoleActivity = {
  database: "available";
  leads: { id: string; name: string; email: string; industry: string; createdAt: string }[];
  audit: { id: string; actor: string; action: string; performedAt: string; organization: string | null; reason: string | null }[];
};

const flagKeys = ["PURCHASES", "CREDIT_MANAGEMENT", "FUEL_MANAGEMENT", "CRM", "ANALYTICS", "AI_INTELLIGENCE", "CUSTOM_DASHBOARDS", "FEL"] as const;
export const consoleFlagInput = z.object({ id: z.uuid(), code: otp, reason: boundedReason,
  capability: z.enum(flagKeys), scope: z.enum(["GLOBAL","ORGANIZATION","INDUSTRY","PLAN"]),
  target: z.string().max(64), enabled: z.boolean(),
}).strict().refine((item) => item.scope === "GLOBAL" ? !item.target : !!item.target);
export type FeatureFlag = Pick<z.output<typeof consoleFlagInput>, "capability" | "scope" | "target" | "enabled">;
export const consoleAiLimitInput = z.object({ id: z.uuid(), code: otp, reason: boundedReason,
  organizationId: z.uuid(), quota: z.number().int().min(1).max(2000),
}).strict();
