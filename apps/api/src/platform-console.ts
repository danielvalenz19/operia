import { Router, type Request, type Response } from "express";
import { asUser, type Transaction } from "@operia/database";
import { consoleAiLimitInput, consoleFlagInput, consolePlanInput, consoleReadInput, consoleReviewInput, consoleTenantInput, type ConsoleActivity, type ConsoleData, type ConsoleRole, type FeatureFlag } from "@operia/contracts";
import { verifyPlatformCode } from "./platform-support";
import { ApiError } from "./workspace";
import { publicPlans } from "./operations/saas";
import { validate } from "./operations/context";

export const platformConsole = Router();

async function role(tx: Transaction) {
  const [result] = await tx.$queryRaw<{ role: ConsoleRole | null }[]>`SELECT operia_console_role() AS role`;
  if (!result?.role) throw new ApiError(403, "Cuadrevo Console requiere una cuenta de plataforma con correo verificado y MFA.");
  return result.role;
}

platformConsole.get("/access", async (_req, res) => {
  res.json({ role: await asUser(res.locals.userId, role) });
});

async function authorize(req: Request, res: Response, code: string, roles: ConsoleRole[]) {
  const actor: string = res.locals.userId;
  const current = await asUser(actor, role);
  if (!roles.includes(current)) throw new ApiError(403, "Tu rol de plataforma no tiene acceso a esta acción.");
  await verifyPlatformCode(req, res, actor, code);
  return actor;
}
const readers: ConsoleRole[] = ["ADMIN", "SUPPORT", "BILLING"];

platformConsole.post("/overview", async (req, res) => {
  const input = validate(consoleReadInput, req.body, "Revisá el código y los filtros.");
  const actor = await authorize(req, res, input.code, readers);
  const data = await asUser(actor, async (tx) => {
    const [row] = await tx.$queryRaw<{ data: Omit<ConsoleData, "requests" | "plans"> | null }[]>`
      SELECT operia_console_read(${input.search}, ${input.page}::int, ${input.state}) AS data
    `;
    if (!row?.data) throw new ApiError(403, "Acceso de plataforma revocado.");
    const [requests] = await tx.$queryRaw<{ records: ConsoleData["requests"] | null }[]>`SELECT operia_console_requests() AS records`;
    if (!requests?.records) throw new ApiError(403, "Acceso de plataforma revocado.");
    const [activity] = await tx.$queryRaw<{ data: ConsoleActivity | null }[]>`SELECT operia_console_activity() AS data`;
    if (!activity?.data) throw new ApiError(403, "Acceso de plataforma revocado.");
    const [flags] = await tx.$queryRaw<{ records: FeatureFlag[] }[]>`SELECT operia_console_flags() AS records`;
    return { ...row.data, requests: requests.records, plans: await publicPlans(tx), activity: activity.data, flags: flags?.records ?? [] };
  });
  res.json(data);
});

platformConsole.post("/tenants/state", async (req, res) => {
  const input = validate(consoleTenantInput, req.body, "Revisá el motivo y el código de autenticación.");
  const actor = await authorize(req, res, input.code, ["ADMIN"]);
  const [result] = await asUser(actor, async (tx) => {
    await tx.$queryRaw`SELECT 1::int AS locked FROM pg_advisory_xact_lock(hashtextextended(${"saas-state:" + input.organizationId}, 0))`;
    return tx.$queryRaw<{ saved: boolean }[]>`
      SELECT operia_console_tenant(${input.organizationId}::uuid,${input.suspended},${input.reason},${input.id}::uuid) AS saved
    `;
  });
  if (!result?.saved) throw new ApiError(409, "La empresa cambió de estado o la acción ya fue registrada.");
  res.json({ suspended: input.suspended });
});

platformConsole.post("/requests/review", async (req, res) => {
  const input = validate(consoleReviewInput, req.body, "Revisá el estado, motivo y código.");
  const actor = await authorize(req, res, input.code, readers);
  const [result] = await asUser(actor, (tx) => tx.$queryRaw<{ saved: boolean }[]>`
    SELECT operia_console_review(${input.organizationId}::uuid,${input.requestId}::uuid,${input.next},${input.expected},${input.reason},${input.id}::uuid) AS saved
  `);
  if (!result?.saved) throw new ApiError(409, "El estado cambió o el rol no puede revisar esta solicitud.");
  res.json({ state: input.next });
});

platformConsole.post("/plans/publish", async (req, res) => {
  const input = validate(consolePlanInput, req.body, "Revisá el precio, límite, motivo y código.");
  const actor = await authorize(req, res, input.code, ["ADMIN", "BILLING"]);
  const [result] = await asUser(actor, (tx) => tx.$queryRaw<{ saved: boolean }[]>`
    SELECT operia_console_publish_plan(${input.plan},${input.version}::int,${input.amountCents}::int,
      ${input.branchLimit}::int,${input.reason},${input.id}::uuid) AS saved
  `);
  if (!result?.saved) throw new ApiError(409, "Esta versión cambió. Consultá el catálogo antes de publicar.");
  res.json({ version: input.version + 1 });
});


platformConsole.post("/flags", async (req, res) => {
  const input = validate(consoleFlagInput, req.body, "Revisá la capacidad, destino, motivo y código.");
  const actor = await authorize(req, res, input.code, ["ADMIN"]);
  const [result] = await asUser(actor, (tx) => tx.$queryRaw<{ saved: boolean }[]>`
    SELECT operia_console_flag(${input.capability},${input.scope},${input.target},${input.enabled},${input.reason},${input.id}::uuid) AS saved
  `);
  if (!result?.saved) throw new ApiError(409, "El destino es inválido o el estado ya coincide.");
  res.json({ enabled: input.enabled });
});

platformConsole.post("/intelligence/quota", async (req, res) => {
  const input = validate(consoleAiLimitInput, req.body, "Revisá la cuota, motivo y código.");
  const actor = await authorize(req, res, input.code, ["ADMIN"]);
  const [result] = await asUser(actor, (tx) => tx.$queryRaw<{ saved: boolean }[]>`
    SELECT operia_console_ai_limit(${input.organizationId}::uuid,${input.quota}::int,${input.reason},${input.id}::uuid) AS saved
  `);
  if (!result?.saved) throw new ApiError(409, "La empresa no está disponible o la cuota ya coincide.");
  res.json({ quota: input.quota });
});
