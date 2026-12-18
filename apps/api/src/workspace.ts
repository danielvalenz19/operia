import type { Response } from "express";
import { hasPermission, readWorkspaceAccess } from "./core-policy";
import { asUser, selectWorkspace, type Transaction } from "@operia/database";

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export function isDuplicate(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

export async function useWorkspace<T>(res: Response, slug: string, run: (tx: Transaction, id: string, role: "OWNER" | "STOCK_MANAGER" | "CASHIER", branchRestricted: boolean) => Promise<T>) {
  const userId: string = res.locals.userId;
  const route: string = res.locals.workspacePath ?? "";
  const analyticQuery = route === "/operations/analytics/query" || route === "/operations/analytics/intelligence";
  return asUser(userId, async (tx) => {
    const membership = await tx.membership.findFirst({
      where: { userId, organization: { slug } },
      select: { organizationId: true, role: true, branchRestricted: true },
    });
    if (!membership) throw new ApiError(404, "Espacio de trabajo no encontrado.");
    await selectWorkspace(tx, membership.organizationId);
    const recoveryRoutes = new Set(["/access", "/operations/support", "/operations/saas/subscription",
      "/operations/saas/requests", "/operations/activity", "/operations/reports", "/operations/catalog/export"]);
    if (!recoveryRoutes.has(route)) {
      await tx.$queryRaw`SELECT 1::int AS locked FROM pg_advisory_xact_lock_shared(hashtextextended(${"saas-state:" + membership.organizationId}, 0))`;
      const [state] = await tx.$queryRaw<{ suspended: boolean }[]>`SELECT operia_tenant_suspended(${membership.organizationId}::uuid) AS suspended`;
      if (state?.suspended) throw new ApiError(423, "La empresa está suspendida. Consultá Suscripción o Soporte.");
    }
    const rule = res.locals.workspaceRule;
    if (rule && (!hasPermission(membership.role, rule.permission) || (rule.companyOnly && membership.branchRestricted))) {
      throw new ApiError(403, "Tu cuenta no tiene permiso para esta operación.");
    }
    if (rule?.capability && !["POS", "INVENTORY"].includes(rule.capability)) {
      const access = await readWorkspaceAccess(tx, membership.organizationId, slug, membership);
      const capability = access.capabilities.find((item) => item.key === rule.capability);
      if (!capability?.available || !capability.included || !capability.enabled) {
        throw new ApiError(403, "Esta capacidad no está habilitada para tu empresa.");
      }
    }
    return run(tx, membership.organizationId, membership.role, membership.branchRestricted);
  }, analyticQuery ? 30_000 : undefined);
}
