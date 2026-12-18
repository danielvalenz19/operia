import { authPool } from "@operia/database";
import { expo } from "@better-auth/expo";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { pilotAllowsEmail, validateWebPilot, webPilotEnabled } from "./pilot";
import { twoFactor } from "better-auth/plugins";
import { queueOperiaMail } from "./mail";

const baseURL = process.env.BETTER_AUTH_URL;
if (!baseURL || !process.env.BETTER_AUTH_SECRET) {
  throw new Error("Configura BETTER_AUTH_URL y BETTER_AUTH_SECRET.");
}

validateWebPilot(baseURL);

export const auth = betterAuth({
  appName: "Cuadrevo",
  plugins: [expo(), twoFactor()],
  trustedOrigins: ["operia://", ...(process.env.NODE_ENV !== "production" ? ["exp://127.0.0.1:*", "exp://localhost:*"] : [])],
  database: authPool,
  baseURL,
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (!webPilotEnabled() || ctx.path !== "/sign-up/email") return;
      const email: unknown = ctx.body?.email;
      if (typeof email === "string" && !pilotAllowsEmail(email)) {
        throw new APIError("FORBIDDEN", { message: "Esta cuenta no está autorizada para el piloto." });
      }
    }),
  },
  databaseHooks: {
    user: { create: { before: async (user) => {
      if (!pilotAllowsEmail(user.email)) throw new APIError("FORBIDDEN", { message: "Esta cuenta no está autorizada para el piloto." });
    } } },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendVerificationEmail: async ({ user, url }) => {
      queueOperiaMail(user.email, "Verificá tu correo en Cuadrevo", `Confirmá tu dirección siguiendo este enlace de Cuadrevo:\n${url}`);
    },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    requireEmailVerification: process.env.OPERIA_REQUIRE_VERIFIED_EMAIL === "true",
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      queueOperiaMail(user.email, "Restablecé tu contraseña de Cuadrevo", `Abrí este enlace para elegir una nueva contraseña:\n${url}`);
    },
  },
  telemetry: { enabled: false },
});
