import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";

const file = new URL("../.env", import.meta.url);
const keys = ["APP_DATABASE_URL", "BETTER_AUTH_SECRET", "BETTER_AUTH_URL", "API_PORT"];
if (keys.some((key) => !process.env[key])) {
  const values = parseEnv(readFileSync(file, "utf8"));
  for (const key of keys) {
    if (values[key]) process.env[key] ??= values[key];
  }
}
