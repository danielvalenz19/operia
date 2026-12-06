import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";

const owner = randomBytes(24).toString("hex");
const app = randomBytes(24).toString("hex");
const secret = randomBytes(32).toString("hex");
const config = [
  `POSTGRES_PASSWORD=${owner}`,
  `OPERIA_APP_PASSWORD=${app}`,
  "POSTGRES_PORT=55432",
  `DATABASE_URL=postgresql://operia_owner:${owner}@127.0.0.1:55432/operia`,
  `APP_DATABASE_URL=postgresql://operia_app:${app}@127.0.0.1:55432/operia`,
  `BETTER_AUTH_SECRET=${secret}`,
  "BETTER_AUTH_URL=http://localhost:3000",
  "API_PORT=4000",
  "",
].join("\n");

try {
  writeFileSync(new URL("../.env", import.meta.url), config, { flag: "wx", mode: 0o600 });
  console.log("Configuración local creada.");
} catch (error) {
  if (error?.code !== "EEXIST") throw error;
  console.log("Se usará la configuración local existente.");
}
