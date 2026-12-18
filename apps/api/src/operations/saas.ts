import { Router } from "express";
import { industries, onboardingInput, planIds, saasRequestInput } from "@operia/contracts";
import type { Transaction } from "@operia/database";
import { readWorkspaceAccess } from "../core-policy";
import { dateWindow } from "../inventory";
import { ApiError } from "../workspace";
import { onceOperation, scoped, validate } from "./context";
import { queueEvent } from "./events";

export const saas = Router({ mergeParams: true });
const requestFields = { id: true, kind: true, target: true, state: true, createdAt: true, reviewedAt: true, reviewNote: true } as const;
const subscriptionFields = { plan: true, state: true, amountCents: true, branchLimit: true, currentEndsAt: true } as const;
const onboardingFields = { step: true, version: true, displayName: true, logoData: true, completedAt: true } as const;

export async function publicPlans(tx: Pick<Transaction, "saasPlanVersion">) {
  const versions = await tx.saasPlanVersion.findMany({ distinct: ["plan"], orderBy: [{ plan: "asc" }, { version: "desc" }] });
  return planIds.flatMap((plan) => versions.filter((item) => item.plan === plan));
}

export async function tenantSuspended(tx: Transaction, organizationId: string) {
  const [row] = await tx.$queryRaw<{ suspended: boolean }[]>`SELECT operia_tenant_suspended(${organizationId}::uuid) AS suspended`;
  return row?.suspended ?? false;
}

export async function enforceBranchLimit(tx: Transaction, organizationId: string) {
  const subscription = await tx.liveSubscription.findUnique({ where: { organizationId }, select: {
    branchLimit: true, activatedAt: true, currentEndsAt: true, state: true,
  } });
  if (subscription?.state !== "active" || !subscription.activatedAt || !subscription.currentEndsAt || subscription.currentEndsAt <= new Date()
    || subscription.branchLimit === null) return;
  if (await tx.branch.count({ where: { organizationId } }) >= subscription.branchLimit) {
    throw new ApiError(409, "Se alcanzó el límite de sucursales contratado.");
  }
}

async function readOnboarding(tx: Transaction, organizationId: string, slug: string) {
  const profile = await tx.workspaceProfile.findUnique({ where: { organizationId }, select: { legalName: true, taxId: true, sector: true, requestedPlan: true } });
  const record = await tx.workspaceOnboarding.findUnique({ where: { organizationId }, select: onboardingFields });
  const access = await readWorkspaceAccess(tx, organizationId, slug, { role: "OWNER", branchRestricted: false });
  const enabled = (key: string) => !!access.capabilities.find((item) => item.key === key)?.enabled;
  return {
    ...(record ?? { step: 1, version: 1, displayName: null, logoData: null, completedAt: null }),
    profile: { legalName: profile?.legalName ?? null, taxId: profile?.taxId ?? null,
      industry: industries.find((item) => item === profile?.sector) ?? (profile?.sector === "RETAIL" ? "GENERAL_RETAIL" : "PHARMACY"),
      requestedPlan: planIds.find((item) => item === profile?.requestedPlan) ?? "COMMERCIAL" },
    capabilities: { FUEL_MANAGEMENT: enabled("FUEL_MANAGEMENT"), CREDIT_MANAGEMENT: enabled("CREDIT_MANAGEMENT"),
      ANALYTICS: enabled("ANALYTICS"), PURCHASES: enabled("PURCHASES") },
    checklist: { branches: await tx.branch.count({ where: { organizationId } }), registers: await tx.cashRegister.count({ where: { organizationId } }),
      products: await tx.product.count({ where: { organizationId, active: true } }), invitations: await tx.workspaceInvitation.count({ where: { organizationId } }) },
  };
}

saas.get<"/saas/onboarding", { slug: string }>("/saas/onboarding", async (req, res) => {
  res.json(await scoped(res, req.params.slug, (tx, org) => readOnboarding(tx, org, req.params.slug), { owner: true }));
});
saas.post<"/saas/onboarding", { slug: string }>("/saas/onboarding", async (req, res) => {
  const input = validate(onboardingInput, req.body, "Revisá los datos del paso.");
  const result = await scoped(res, req.params.slug, async (tx, organizationId, actorId) => {
    const where = { organizationId };
    const record = await tx.workspaceOnboarding.upsert({ where, create: where, update: {} });
    const step = { PROFILE: 1, PREFERENCES: 2, PLAN: 3, FINISH: 4 }[input.action];
    if (record.version !== input.version || record.step < step) throw new ApiError(409, "El progreso cambió. Volvé a cargar este paso.");
    if (input.action === "PROFILE") {
      const data = { legalName: input.legalName || null, taxId: input.taxId || null, sector: input.industry };
      await tx.workspaceProfile.upsert({ where, create: { organizationId, ...data }, update: data });
    }
    if (input.action === "PLAN") {
      const data = { requestedPlan: input.requestedPlan };
      await tx.workspaceProfile.upsert({ where, create: { organizationId, ...data }, update: data });
    }
    if (input.action === "PREFERENCES") {
      for (const [capability, enabled] of Object.entries(input.capabilities)) {
        const key = { organizationId, capability };
        await tx.organizationCapability.upsert({ where: { organizationId_capability: key },
          create: { ...key, enabled, updatedBy: actorId }, update: { enabled, updatedBy: actorId } });
      }
    }
    await tx.workspaceOnboarding.update({ where, data: {
      version: { increment: 1 }, step: Math.max(record.step, Math.min(step + 1, 4)),
      ...(input.action === "PREFERENCES" ? { displayName: input.displayName || null, logoData: input.logoData } : {}),
      ...(input.action === "FINISH" && !record.completedAt ? { completedAt: new Date() } : {}),
    } });
    if (input.action === "FINISH") await queueEvent(tx, { organizationId, kind: "ONBOARDING_COMPLETED", referenceId: organizationId, title: "Configuración inicial completada" });
    return readOnboarding(tx, organizationId, req.params.slug);
  }, { owner: true, write: true });
  res.json(result);
});

saas.get<"/saas/subscription", { slug: string }>("/saas/subscription", async (req, res) => {
  res.json(await scoped(res, req.params.slug, async (tx, organizationId) => {
    const profile = await tx.workspaceProfile.findUnique({ where: { organizationId }, select: { requestedPlan: true } });
    const access = await readWorkspaceAccess(tx, organizationId, req.params.slug, { role: "OWNER", branchRestricted: false });
    const since = new Date(dateWindow().today.slice(0, 7) + "-01T00:00:00-06:00");
    const [team] = await tx.$queryRaw<{ count: number }[]>`
      SELECT count(*)::int AS count FROM operia_team_members(${organizationId}::uuid)
    `;
    const ai = await tx.analyticsAiRun.aggregate({ where: { organizationId, createdAt: { gte: since } }, _count: true,
      _sum: { inputTokens: true, outputTokens: true } });
    return {
      requestedPlan: profile?.requestedPlan ?? "COMMERCIAL", effectivePlan: access.plan,
      suspended: await tenantSuspended(tx, organizationId), plans: await publicPlans(tx),
      subscription: await tx.liveSubscription.findUnique({ where: { organizationId }, select: subscriptionFields }),
      usage: { branches: await tx.branch.count({ where: { organizationId } }), members: team?.count ?? 0,
        registers: await tx.cashRegister.count({ where: { organizationId } }), dashboards: await tx.analyticsDashboard.count({ where: { organizationId, archived: false } }),
        aiQueries: ai._count, aiTokens: (ai._sum.inputTokens ?? 0) + (ai._sum.outputTokens ?? 0) },
      history: await tx.saasSubscriptionHistory.findMany({ where: { organizationId }, orderBy: [{ recordedAt: "desc" }, { id: "desc" }], take: 50,
        select: { id: true, plan: true, state: true, amountCents: true, currentEndsAt: true, recordedAt: true } }),
      requests: await tx.saasRequest.findMany({ where: { organizationId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 50, select: requestFields }),
    };
  }, { owner: true }));
});

saas.post<"/saas/requests", { slug: string }>("/saas/requests", async (req, res) => {
  const data = validate(saasRequestInput, req.body, "Elegí el tipo de solicitud y un motivo.");
  const result = await scoped(res, req.params.slug, (tx, organizationId, createdBy) =>
    onceOperation(tx, organizationId, "saas-request", data, async () => {
      const outstanding = await tx.saasRequest.findFirst({ where: { organizationId, kind: data.kind, target: data.target,
        state: { in: ["OPEN", "IN_REVIEW"] } }, select: { id: true } });
      if (outstanding) throw new ApiError(409, "Ya hay una solicitud del mismo tipo en revisión.");
      await tx.$executeRaw`
        INSERT INTO "SaasRequest" ("organizationId",id,kind,target,reason,"createdBy")
        VALUES (${organizationId}::uuid,${data.id}::uuid,${data.kind},${data.target},${data.reason},${createdBy})
      `;
      await queueEvent(tx, { organizationId, kind: "SAAS_REQUEST_CREATED", referenceId: data.id, title: "Solicitud de Cuadrevo registrada" });
      return { id: data.id };
    }), { owner: true, write: true });
  res.status(201).json(result);
});
