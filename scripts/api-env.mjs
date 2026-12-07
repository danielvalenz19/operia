import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

const file = new URL("../.env", import.meta.url);
const keys = ["APP_DATABASE_URL", "BETTER_AUTH_SECRET", "BETTER_AUTH_URL", "API_PORT", "API_HOST", "OPERIA_SMTP_HOST", "OPERIA_SMTP_PORT", "OPERIA_SMTP_SECURE", "OPERIA_SMTP_USER", "OPERIA_SMTP_PASSWORD", "OPERIA_MAIL_FROM", "OPERIA_REQUIRE_VERIFIED_EMAIL", "OPERIA_BILLING_TEST_ORG", "OPERIA_RECURRENTE_TEST_KEY", "OPERIA_RECURRENTE_WEBHOOK_SECRET", "OPERIA_RECURRENTE_SANDBOX_ID", "OPERIA_FEL_TEST_ORG", "OPERIA_FEL_TEST_USERNAME", "OPERIA_FEL_TEST_PASSWORD"];
if (existsSync(file)) {
  const values = parseEnv(readFileSync(file, "utf8"));
  for (const key of keys) {
    if (values[key]) process.env[key] ??= values[key];
  }
}
