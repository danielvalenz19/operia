import type { Response } from "express";
import { asUser, selectWorkspace, type Transaction } from "@operia/database";

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export function isDuplicate(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

export async function useWorkspace<T>(res: Response, slug: string, run: (tx: Transaction, id: string, role: "OWNER" | "STOCK_MANAGER" | "CASHIER") => Promise<T>) {
  const userId: string = res.locals.userId;
  return asUser(userId, async (tx) => {
    const membership = await tx.membership.findFirst({
      where: { userId, organization: { slug } },
      select: { organizationId: true, role: true },
    });
    if (!membership) throw new ApiError(404, "Espacio de trabajo no encontrado.");
    await selectWorkspace(tx, membership.organizationId);
    return run(tx, membership.organizationId, membership.role);
  });
}
