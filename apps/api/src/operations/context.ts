import { createHash } from "node:crypto";
import type { Response } from "express";
import type { Transaction } from "@operia/database";
import { ApiError, useWorkspace } from "../workspace";

export const digest = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
export const dateOnly = (date: Date) => date.toISOString().slice(0, 10);

export function scoped<T>(res: Response, slug: string, run: (tx: Transaction, organizationId: string, actorId: string, role: "OWNER" | "STOCK_MANAGER" | "CASHIER") => Promise<T>,
  { write = false, owner = false, checkout = false, acknowledgment = false } = {}) {
  return useWorkspace(res, slug, async (tx, organizationId, role) => {
    if (owner && role !== "OWNER") throw new ApiError(403, "Esta operación requiere permiso de administrador.");
    if (checkout) {
      if (role !== "OWNER" && role !== "CASHIER") throw new ApiError(403, "Esta operación requiere permiso de caja.");
      if (write) await tx.$queryRaw`SELECT set_config('operia.checkout', 'yes', true)`;
    } else if (write && !acknowledgment && role === "CASHIER" && !owner) {
      throw new ApiError(403, "La cuenta de caja no tiene permiso para editar inventario.");
    }
    if (write) await lockOperations(tx, organizationId);
    return run(tx, organizationId, res.locals.userId, role);
  });
}

export async function lockOperations(tx: Transaction, organizationId: string) {
  await tx.$queryRaw`SELECT 1::int AS locked FROM pg_advisory_xact_lock(hashtextextended(${"inventory:" + organizationId}, 0))`;
}

export async function requireBranch(tx: Transaction, organizationId: string, id: string) {
  const branch = await tx.branch.findUnique({ where: { organizationId_id: { organizationId, id } }, select: { id: true, name: true } });
  if (!branch) throw new ApiError(404, "Sucursal no encontrada.");
  return branch;
}

export function validate<T>(schema: { safeParse(value: unknown): { success: true; data: T } | { success: false } }, input: unknown, error: string) {
  const result = schema.safeParse(input);
  if (!result.success) throw new ApiError(400, error);
  return result.data;
}

export async function onceOperation(tx: Transaction, organizationId: string, type: string, input: { id: string },
  execute: () => Promise<Record<string, string | number | boolean | null>>) {
  const key = { organizationId, id: input.id };
  const prior = await tx.inventoryOperation.findUnique({ where: { organizationId_id: key } });
  const hash = digest(input);
  if (prior) {
    if (prior.digest !== hash || prior.type !== type) throw new ApiError(409, "El identificador ya corresponde a otra operación.");
    return prior.result;
  }
  const result = await execute();
  await tx.inventoryOperation.create({ data: { ...key, type, digest: hash, result } });
  return result;
}

export function likeFilter(value: string) {
  return { contains: value.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const };
}
