import { z } from "zod";

export const armVersionInput = z.strictObject({
  name: z.string().trim().min(2).max(80),
  branchIds: z.array(z.uuid()).min(1).max(20).refine((ids) => ids.length === new Set(ids).size),
  dailyLimit: z.number().int().min(1).max(100).default(20),
  quoteLimitCents: z.number().int().min(100).max(100_000_000).default(250_000),
  introduction: z.string().trim().min(2).max(160).default("Asistente comercial"),
  allowPlanning: z.boolean().default(false),
});

export const armStateInput = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("PUBLISH"), version: z.number().int().positive(), revision: z.number().int().positive() }),
  z.strictObject({ action: z.literal("PAUSE"), revision: z.number().int().positive() }),
]);

const query = z.string().trim().min(2).max(240);
const fields = {
  id: z.uuid(), branchId: z.uuid(), query,
  intent: z.enum(["LOOKUP", "QUOTE", "HANDOFF"]),
  quantity: z.number().int().min(1).max(99).default(1),
  provider: z.enum(["RULES", "OPENAI"]).default("RULES"),
};
export const armRunInput = z.discriminatedUnion("mode", [
  z.strictObject({ ...fields, mode: z.literal("PLAYGROUND"), version: z.number().int().positive() }),
  z.strictObject({ ...fields, mode: z.literal("CONVERSATION"), conversationId: z.uuid() }),
]);
export const armDecisionInput = z.strictObject({ action: z.enum(["APPROVE", "REJECT", "TAKE_OVER"]) });

export const armPlan = z.strictObject({ action: z.enum(["SEARCH", "CLARIFY", "HANDOFF"]), query: z.string().trim().max(80) });
export const armPlanSchema = armPlan.refine((plan) => plan.action !== "SEARCH" || plan.query.length >= 2);
export type ArmSettings = z.output<typeof armVersionInput>;
export type ArmInput = z.output<typeof armRunInput>;
export type ArmProduct = { productId: string; variantId: string | null; name: string; sku: string; priceCents: number; available: number; quotable: boolean };
export type ArmResult = {
  action: "LOOKUP" | "QUOTE" | "CLARIFY" | "HANDOFF";
  branch: string; observedAt: string; products: ArmProduct[]; totalCents?: number;
  quantity?: number; preview: string;
};
