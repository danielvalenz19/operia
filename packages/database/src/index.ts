import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "./generated/client";
import type { Prisma } from "./generated/client";

const connectionString = process.env.APP_DATABASE_URL;
if (!connectionString) throw new Error("APP_DATABASE_URL es requerida.");

export const authPool = new Pool({ connectionString });
authPool.on("error", () => {
  console.error(JSON.stringify({ level: "error", component: "authPool", message: "Se perdió una conexión inactiva a PostgreSQL." }));
});

export function createDatabaseClient(databaseUrl: string) {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
}

export const db = createDatabaseClient(connectionString);
export type Transaction = Prisma.TransactionClient;
export type { Prisma };

export function asUser<T>(userId: string, run: (tx: Transaction) => Promise<T>, timeout?: number) {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT set_config('operia.user_id', ${userId}, true)`;
    return run(tx);
  }, timeout ? { timeout } : undefined);
}

export async function selectWorkspace(tx: Transaction, organizationId: string) {
  await tx.$queryRaw`SELECT set_config('operia.organization_id', ${organizationId}, true)`;
}
