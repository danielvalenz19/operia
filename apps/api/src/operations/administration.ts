import { pilotAllowsEmail } from "../pilot";
import { createHash, randomBytes } from "node:crypto";
import { Router } from "express";
import { branchAccessInput, capabilityChangeInput, type TeamMember, fuelStationInput, invitationInput, invitationToken, type Profile, profileInput, supportInput } from "@operia/contracts";
import { asUser } from "@operia/database";
import { queueOperiaMail } from "../mail";
import { ApiError, isDuplicate } from "../workspace";
import { enforceBranchLimit, tenantSuspended } from "./saas";
import { queueEvent } from "./events";
import { readWorkspaceAccess } from "../core-policy";
import { onceOperation, scoped, validate } from "./context";

export const administration = Router({ mergeParams: true });
const defaults: Profile = { legalName: null, taxId: null, sector: "PHARMACY", certifier: null, requestedPlan: "COMMERCIAL" };
const invitationDigest = (token: string) => createHash("sha256").update(token).digest("hex");

export async function acceptInvitation(userId: string, body: unknown) {
  const { token } = validate(invitationToken, body, "Invitación inválida.");
  return asUser(userId, async (tx) => {
    const [result] = await tx.$queryRaw<{ organizationId: string | null }[]>`
      SELECT operia_accept_invitation(${invitationDigest(token)})::text AS "organizationId"
    `;
    if (!result?.organizationId) throw new ApiError(403, "Verificá el correo invitado o solicitá otro enlace si venció.");
    if (await tenantSuspended(tx, result.organizationId)) throw new ApiError(423, "La empresa está suspendida.");
    return { id: result.organizationId };
  });
}

administration.get<"/settings", { slug: string }>("/settings", async (req, res) => {
  const result = await scoped(res, req.params.slug, async (tx, organizationId) => {
    const profile = await tx.workspaceProfile.findUnique({ where: { organizationId },
      select: { legalName: true, taxId: true, sector: true, certifier: true, requestedPlan: true },
    });
    const invitations = await tx.workspaceInvitation.findMany({
      where: { organizationId }, orderBy: { createdAt: "desc" }, take: 30,
      select: { id: true, email: true, role: true, expiresAt: true, acceptedAt: true },
    });
    return { profile: profile ?? defaults, invitations, branchCount: await tx.branch.count({ where: { organizationId } }) };
  }, { owner: true });
  res.json(result);
});

administration.post<"/settings", { slug: string }>("/settings", async (req, res) => {
  const data = validate(profileInput, req.body, "Revisá los datos de la empresa.");
  await scoped(res, req.params.slug, (tx, organizationId) => tx.workspaceProfile.upsert({
    where: { organizationId }, create: { organizationId, ...data }, update: data,
  }), { write: true, owner: true });
  res.json({ saved: true });
});

administration.post<"/invitations", { slug: string }>("/invitations", async (req, res) => {
  const data = validate(invitationInput, req.body, "Ingresá un correo válido.");
  if (!pilotAllowsEmail(data.email)) throw new ApiError(403, "Ese correo no está autorizado para el piloto.");
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
  await scoped(res, req.params.slug, (tx, organizationId, invitedBy) => tx.workspaceInvitation.create({
    data: { organizationId, invitedBy, tokenHash: invitationDigest(token), expiresAt, email: data.email, role: data.role },
    select: { id: true },
  }), { write: true, owner: true });
  const url = new URL("/", process.env.BETTER_AUTH_URL);
  url.searchParams.set("invite", token);
  queueOperiaMail(data.email, "Invitación al equipo de Cuadrevo", `Abrí el enlace e ingresá con el correo invitado:\n${url.href}`);
  res.status(201).json({ expiresAt });
});

administration.post<"/branches", { slug: string }>("/branches", async (req, res) => {
  const data = validate(fuelStationInput, req.body, "Ingresá un nombre para la sucursal.");
  try {
    const branch = await scoped(res, req.params.slug, async (tx, organizationId) => {
      await enforceBranchLimit(tx, organizationId);
      return tx.branch.create({ data: { ...data, organizationId }, select: { id: true, name: true } });
    }, { write: true, owner: true });
    res.status(201).json(branch);
  } catch (error) {
    if (isDuplicate(error)) throw new ApiError(409, "Esa sucursal ya existe.");
    throw error;
  }
});

administration.get<"/support", { slug: string }>("/support", async (req, res) => {
  const requests = await scoped(res, req.params.slug, (tx, organizationId) => tx.supportRequest.findMany({
    where: { organizationId }, orderBy: { createdAt: "desc" }, take: 50, select: {
      id: true, subject: true, description: true, priority: true, status: true, createdAt: true,
    },
  }), { owner: true });
  res.json({ requests });
});

administration.post<"/support", { slug: string }>("/support", async (req, res) => {
  const input = validate(supportInput, req.body, "Revisá el asunto y el detalle de la solicitud.");
  const result = await scoped(res, req.params.slug, (tx, organizationId, createdBy) => onceOperation(tx, organizationId, "support", input, async () => {
    await tx.supportRequest.create({ data: { ...input, organizationId, createdBy }, select: { id: true } });
    return { id: input.id };
  }), { owner: true, write: true });
  res.status(201).json(result);
});

administration.post<"/capabilities", { slug: string }>("/capabilities", async (req, res) => {
  const input = validate(capabilityChangeInput, req.body, "Elegí una capacidad configurable.");
  const result = await scoped(res, req.params.slug, (tx, organizationId, actorId) => onceOperation(tx, organizationId, "capability-change", input, async () => {
    const access = await readWorkspaceAccess(tx, organizationId, req.params.slug, { role: "OWNER", branchRestricted: false });
    const capability = access.capabilities.find((item) => item.key === input.capability);
    if (input.enabled && (!capability?.available || !capability.included)) throw new ApiError(403, "La capacidad requiere el plan correspondiente.");
    const key = { organizationId, capability: input.capability };
    await tx.organizationCapability.upsert({
      where: { organizationId_capability: key }, create: { ...key, enabled: input.enabled, updatedBy: actorId },
      update: { enabled: input.enabled, updatedBy: actorId },
    });
    await queueEvent(tx, { organizationId, kind: "CAPABILITY_CHANGED", referenceId: input.id,
      title: input.enabled ? "Capacidad activada" : "Capacidad desactivada", description: input.capability });
    return { saved: true };
  }), { owner: true, write: true });
  res.json(result);
});

administration.get<"/team/access", { slug: string }>("/team/access", async (req, res) => {
  const result = await scoped(res, req.params.slug, async (tx, organizationId) => ({
    members: await tx.$queryRaw<TeamMember[]>`SELECT * FROM operia_team_members(${organizationId}::uuid)`,
    branches: await tx.branch.findMany({ where: { organizationId }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  }), { owner: true });
  res.json(result);
});

administration.post<"/team/access", { slug: string }>("/team/access", async (req, res) => {
  const input = validate(branchAccessInput, req.body, "Elegí un miembro y al menos una sucursal, o acceso a toda la empresa.");
  const result = await scoped(res, req.params.slug, (tx, organizationId) => onceOperation(tx, organizationId, "branch-access", input, async () => {
    const [row] = await tx.$queryRaw<{ saved: boolean }[]>`
      SELECT operia_manage_branch_access(${organizationId}::uuid, ${input.userId}, ${input.branchIds}::uuid[]) AS saved
    `;
    if (!row?.saved) throw new ApiError(404, "El miembro o la sucursal no está disponible para asignación.");
    await queueEvent(tx, { organizationId, kind: "PERMISSION_CHANGED", referenceId: input.id, title: "Acceso a sucursales actualizado" });
    return { saved: true };
  }), { owner: true, write: true });
  res.json(result);
});
