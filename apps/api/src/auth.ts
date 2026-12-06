import { authPool } from "@operia/database";
import { betterAuth } from "better-auth";

const baseURL = process.env.BETTER_AUTH_URL;
if (!baseURL || !process.env.BETTER_AUTH_SECRET) {
  throw new Error("Configura BETTER_AUTH_URL y BETTER_AUTH_SECRET.");
}

export const auth = betterAuth({
  appName: "Operia",
  database: authPool,
  baseURL,
  emailAndPassword: { enabled: true, minPasswordLength: 10 },
  telemetry: { enabled: false },
});
