import { z } from "zod";

const note = z.string().trim().max(180).nullish().transform((value) => value || null);

export const expenseInput = z.object({
  id: z.uuid(),
  branchId: z.uuid(),
  cashShiftId: z.uuid().nullish().transform((id) => id ?? null),
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().min(2).max(180),
  amountCents: z.number().int().min(1).max(100_000_000),
  businessDate: z.iso.date(),
  method: z.enum(["CASH", "CARD", "TRANSFER", "OTHER"]),
  reference: note,
  notes: note,
}).refine((expense) => expense.method === "CASH" ? !!expense.cashShiftId : !expense.cashShiftId,
  "Vinculá una caja abierta solo para los gastos en efectivo.");

export const expenseFilter = z.object({
  branch: z.uuid(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});

export type OperationalExpense = {
  id: string; category: string; description: string; amountCents: number; businessDate: string; method: "CASH" | "CARD" | "TRANSFER" | "OTHER";
  reference: string | null; notes: string | null; createdAt: string; branch: { id: string; name: string };
};
