import { authPool } from "@operia/database";
import { betterAuth } from "better-auth";
import { twoFactor } from "better-auth/plugins";
import { queueOperiaMail } from "./mail";

const baseURL = process.env.BETTER_AUTH_URL;
if (!baseURL || !process.env.BETTER_AUTH_SECRET) {
  throw new Error("Configura BETTER_AUTH_URL y BETTER_AUTH_SECRET.");
}

export const auth = betterAuth({
  appName: "Operia",
  plugins: [twoFactor()],
  database: authPool,
  baseURL,
  emailVerification: {
    sendOnSignUp: true,
    sendVerificationEmail: async ({ user, url }) => {
      queueOperiaMail(user.email, "Verificá tu correo en Operia", `Confirmá tu dirección siguiendo este enlace de Operia:\n${url}`);
    },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    requireEmailVerification: process.env.OPERIA_REQUIRE_VERIFIED_EMAIL === "true",
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      queueOperiaMail(user.email, "Restablecé tu contraseña de Operia", `Abrí este enlace para elegir una nueva contraseña:\n${url}`);
    },
  },
  telemetry: { enabled: false },
});
