import { z } from "zod";

export const workspaceInput = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().toLowerCase().min(3).max(63)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Usá letras, números y guiones.")
    .refine((slug) => !["api", "admin", "auth", "operia", "www"].includes(slug), "Identificador reservado."),
});

const sku = z.string().trim().toUpperCase().min(1).max(64);
export const receiptInput = z.object({
  sku,
  product: z.string().trim().min(2).max(160),
  branchId: z.uuid(),
  code: z.string().trim().toUpperCase().min(1).max(64),
  expiresAt: z.iso.date(),
  quantity: z.number().int().min(1).max(1_000_000),
});
export const lotFilter = z.object({
  q: z.string().trim().max(160).optional(),
  branch: z.uuid().optional(),
  status: z.enum(["all", "expired", "expiring", "current"]).default("all"),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});

export type Workspace = { id: string; slug: string; name: string };
export type Branch = { id: string; name: string };
export type Lot = {
  id: string;
  code: string;
  expiresAt: string | null;
  quarantined: boolean;
  quantity: number;
  product: { id: string; sku: string; name: string; trackSerialized: boolean };
  branch: Branch;
  status: "expired" | "expiring" | "current";
};
export type Inventory = {
  lots: Lot[];
  branches: Branch[];
  today: string;
  total: number;
  page: number;
  pageSize: number;
};

export const lotIdInput = z.uuid();

export type LotHistory = {
  movements: { id: string; createdAt: string; quantity: number; kind: string; reason: string | null }[];
};

export * from "./fuel";

export * from "./operations";

export * from "./administration";

export * from "./crm";

export * from "./core";

export * from "./credit";
export * from "./expense";

export * from "./analytics";

export * from "./saas";
export * from "./commercial";
export * from "./arm";
