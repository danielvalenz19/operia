import { triageInput } from "@operia/contracts";
import { Router, type Request, type Response } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { db } from "@operia/database";
import { auth } from "./auth";
import { ApiError } from "./workspace";

export const platformSupport = Router();

function operator(res: Response) {
  const id: string = res.locals.userId;
  const allowed = (process.env.OPERIA_SUPPORT_USER_IDS ?? "").split(",").map((value) => value.trim());
  if (!allowed.includes(id) || !res.locals.emailVerified) throw new ApiError(403, "Esta consola requiere una cuenta de soporte con correo verificado.");
  return id;
}

platformSupport.get("/access", (_req, res) => {
  operator(res);
  res.json({ enrolled: !!res.locals.twoFactorEnabled });
});

export async function verifyPlatformCode(req: Request, res: Response, actor: string, code: unknown) {
  if (!res.locals.twoFactorEnabled) throw new ApiError(403, "Configurá la autenticación de dos pasos.");
  if (typeof code !== "string" || !/^\d{6}$/.test(code)) throw new ApiError(400, "Ingresá seis dígitos.");
  const [attempt] = await db.$queryRaw<{ allowed: boolean }[]>`SELECT operia_support_attempt(${actor}) AS allowed`;
  if (!attempt?.allowed) throw new ApiError(429, "Demasiados intentos. Volvé a probar cuando se libere el acceso.");
  try {
    await auth.api.verifyTOTP({ headers: fromNodeHeaders(req.headers), body: { code, trustDevice: false } });
  } catch {
    throw new ApiError(403, "El código del autenticador es inválido o venció.");
  }
  return actor;
}

platformSupport.post("/inbox", async (req, res) => {
  const actor = await verifyPlatformCode(req, res, operator(res), req.body?.code);
  const records = await db.$queryRaw`SELECT * FROM operia_support_inbox(${actor})`;
  res.json({ records });
});

platformSupport.post("/triage", async (req, res) => {
  const input = triageInput.safeParse(req.body);
  if (!input.success) throw new ApiError(400, "Revisá la solicitud, el estado y el código.");
  const { code, organizationId, ticketId, expected, next } = input.data;
  const actor = await verifyPlatformCode(req, res, operator(res), code);
  const [result] = await db.$queryRaw<{ updated: boolean }[]>`
    SELECT operia_triage_ticket(${actor}, ${organizationId}::uuid, ${ticketId}::uuid, ${expected}, ${next}) AS updated
  `;
  if (!result?.updated) throw new ApiError(409, "El estado cambió o la transición no está disponible.");
  res.json({ status: next });
});
