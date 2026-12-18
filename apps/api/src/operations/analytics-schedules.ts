import { Router } from "express";
import { analyticsExportRows, analyticsQuery, analyticsScheduleInput, lotIdInput, type AnalyticsResult } from "@operia/contracts";
import { asUser, db, selectWorkspace } from "@operia/database";
import { dateWindow } from "../inventory";
import { ApiError } from "../workspace";
import { readWorkspaceAccess } from "../core-policy";
import { dateOnly, onceOperation, requireBranch, scoped, validate } from "./context";
import { queryAccess } from "./analytics";
import { queueEvent } from "./events";
import { tenantSuspended } from "./saas";

export const analyticsSchedules = Router({ mergeParams: true });
type ScheduledRun = {
  organizationId: string; id: string; dueAt: Date; attempts: number; frequency: string;
  branches: unknown; channel: string; slug: string; createdBy: string;
};

analyticsSchedules.get<"/analytics/schedules", { slug: string }>("/analytics/schedules", async (req, res) => {
  res.json(await scoped(res, req.params.slug, async (tx, organizationId) => ({
    schedules: await tx.analyticsSchedule.findMany({ where: { organizationId }, take: 50, orderBy: [{ cancelled: "asc" }, { nextAt: "asc" }, { id: "asc" }],
      select: { id: true, name: true, frequency: true, nextAt: true, cancelled: true } }),
    executions: await tx.analyticsExecution.findMany({ where: { organizationId }, orderBy: [{ dueAt: "desc" }, { id: "desc" }], take: 25,
      select: { id: true, dueAt: true, status: true, attempts: true, schedule: { select: { name: true } } } }),
  }), { owner: true }));
});
analyticsSchedules.post<"/analytics/schedules", { slug: string }>("/analytics/schedules", async (req, res) => {
  const input = validate(analyticsScheduleInput, req.body, "Revisá la frecuencia, fecha y sucursales.");
  const { starts, ...data } = input;
  const nextAt = new Date(starts + "T08:00:00-06:00");
  const result = await scoped(res, req.params.slug, (tx, organizationId, createdBy) => onceOperation(tx, organizationId, "analytics-schedule", input, async () => {
    if (nextAt <= new Date()) throw new ApiError(400, "Elegí un día futuro. El reporte se genera a las 08:00 de Guatemala.");
    if (await tx.analyticsSchedule.count({ where: { organizationId, cancelled: false, nextAt: { not: null } } }) >= 10) {
      throw new ApiError(409, "Se alcanzó el límite de diez programaciones activas.");
    }
    for (const id of data.branches) await requireBranch(tx, organizationId, id);
    await tx.analyticsSchedule.create({ data: { ...data, organizationId, createdBy, nextAt }, select: { id: true } });
    return { id: data.id };
  }), { owner: true, write: true });
  res.status(201).json(result);
});
analyticsSchedules.post<"/analytics/schedules/:id/cancel", { slug: string; id: string }>("/analytics/schedules/:id/cancel", async (req, res) => {
  const id = validate(lotIdInput, req.params.id, "Programación inválida.");
  await scoped(res, req.params.slug, async (tx, organizationId) => {
    const where = { organizationId, id };
    if (!(await tx.analyticsSchedule.updateMany({ where, data: { cancelled: true, nextAt: null } })).count) throw new ApiError(404, "Programación no encontrada.");
    await tx.analyticsExecution.updateMany({ where: { organizationId, scheduleId: id, status: { in: ["READY", "RUNNING"] } },
      data: { status: "CANCELLED", finishedAt: new Date(), leaseUntil: null } });
  }, { owner: true, write: true });
  res.json({ cancelled: true });
});

analyticsSchedules.get<"/analytics/executions/:id", { slug: string; id: string }>("/analytics/executions/:id", async (req, res) => {
  const id = validate(lotIdInput, req.params.id, "Ejecución inválida.");
  const data = await scoped(res, req.params.slug, async (tx, organizationId) => {
    const record = await tx.analyticsExecution.findFirst({ where: { organizationId, id, status: "SUCCEEDED" }, select: { result: true } });
    if (!record?.result) throw new ApiError(404, "Reporte no disponible.");
    const result = record.result as unknown as AnalyticsResult;
    // A saved result is accessible only while the same branches and datasets are authorized.
    for (const branch of result.branches) await requireBranch(tx, organizationId, branch.id);
    const access = await readWorkspaceAccess(tx, organizationId, req.params.slug, { role: "OWNER", branchRestricted: false });
    const enabled = (key: string) => access.capabilities.some((item) => item.key === key && item.available && item.included && item.enabled);
    if ((result.groups.some((item) => item.dimension === "fuel") && !enabled("FUEL_MANAGEMENT"))
      || (result.portfolio && !enabled("CREDIT_MANAGEMENT"))) throw new ApiError(403, "Una capacidad del reporte dejó de estar disponible.");
    return result;
  }, { owner: true });
  if (req.query.format === "csv") {
    const rows = analyticsExportRows(data).map((row) => row.map((cell) => {
      const value = typeof cell === "string" && (/^\s*[=+@-]|^[\t\r\n]/).test(cell) ? "'" + cell : String(cell);
      return '"' + value.replaceAll('"', '""') + '"';
    }).join(","));
    res.type("text/csv; charset=utf-8").attachment("cuadrevo-reporte-programado.csv").send("\uFEFF" + rows.join("\r\n"));
    return;
  }
  res.json(data);
});

export async function tickAnalyticsSchedules() {
  const [job] = await db.$queryRaw<ScheduledRun[]>`SELECT * FROM operia_claim_analytics_execution()`;
  if (!job) return;
  try {
    const ran = await asUser(job.createdBy, async (tx) => {
      await selectWorkspace(tx, job.organizationId);
      const member = await tx.membership.findUnique({ where: { organizationId_userId: { organizationId: job.organizationId, userId: job.createdBy } },
        select: { role: true, branchRestricted: true, user: { select: { emailVerified: true } } } });
      if (!member?.user.emailVerified || member.role !== "OWNER" || member.branchRestricted || await tenantSuspended(tx, job.organizationId)) return false;
      const access = await readWorkspaceAccess(tx, job.organizationId, job.slug, member);
      if (!access.capabilities.some((item) => item.key === "CUSTOM_DASHBOARDS" && item.enabled && item.included)) return false;
      const day = dateWindow(job.dueAt).today;
      const prior = new Date(Date.parse(day) - 86_400_000);
      const from = job.frequency === "MONTHLY" ? dateOnly(new Date(Date.UTC(prior.getUTCFullYear(), prior.getUTCMonth(), 1)))
        : dateOnly(new Date(Date.parse(day) - (job.frequency === "WEEKLY" ? 7 : 1) * 86_400_000));
      const query = analyticsQuery.parse({ from, to: dateOnly(prior), branches: job.branches, channel: job.channel, comparison: "previous" });
      const result = await queryAccess(tx, job.organizationId, job.slug, query);
      const updated = await tx.analyticsExecution.updateMany({
        where: { organizationId: job.organizationId, id: job.id, status: "RUNNING", attempts: job.attempts },
        data: { status: "SUCCEEDED", finishedAt: new Date(), leaseUntil: null, result },
      });
      if (updated.count) await queueEvent(tx, {
        organizationId: job.organizationId, kind: "ANALYTICS_REPORT_READY", referenceId: job.id, title: "Reporte programado disponible",
      });
      return true;
    }, 30_000);
    if (!ran) await db.$queryRaw`SELECT operia_close_analytics_execution(${job.organizationId}::uuid,${job.id}::uuid,${job.attempts}::int,'CANCELLED')`;
  } catch {
    if (job.attempts >= 3) await db.$queryRaw`SELECT operia_close_analytics_execution(${job.organizationId}::uuid,${job.id}::uuid,${job.attempts}::int,'FAILED')`;
  }
}

export function startAnalyticsScheduleWorker() {
  let busy = false;
  const tick = async () => {
    if (busy) return;
    busy = true;
    try { await tickAnalyticsSchedules(); }
    catch { console.error(JSON.stringify({ level: "error", error: "AnalyticsScheduleWorker" })); }
    finally { busy = false; }
  };
  if (process.env.OPERIA_DISABLE_ANALYTICS_WORKER === "true") return;
  const timer = setInterval(() => void tick(), 30_000);
  timer.unref();
  void tick();
}
