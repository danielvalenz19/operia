import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
import { defineConfig } from "prisma/config";

if (!process.env.DATABASE_URL) loadEnvFile(fileURLToPath(new URL("../../.env", import.meta.url)));

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: { url: process.env.DATABASE_URL },
});
