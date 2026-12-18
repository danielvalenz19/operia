import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
import { performance } from "node:perf_hooks";
import { authPool, createDatabaseClient, db, selectWorkspace, type Transaction } from "@operia/database";
import { readAnalytics } from "../src/operations/analytics-data";

const rollback = new Error("rollback benchmark fixture");
const url = new URL(process.env.APP_DATABASE_URL!);
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(url.hostname), "El benchmark solo se ejecuta contra PostgreSQL local.");
loadEnvFile(fileURLToPath(new URL("../../../.env", import.meta.url)));
const fixtureUrl = new URL(process.env.DATABASE_URL!);
assert.equal(fixtureUrl.host + fixtureUrl.pathname, url.host + url.pathname, "Las dos conexiones deben usar la misma base local.");
const fixtures = createDatabaseClient(fixtureUrl.href);

async function seed(tx: Transaction, scenario: { organizationId: string; branchId: string; shiftId: string; lotId: string; actorId: string }, count: number, offset: number) {
  const { organizationId, branchId, shiftId, lotId, actorId } = scenario;
  await tx.$executeRaw`
    INSERT INTO "RetailSale" ("organizationId",id,"branchId","shiftId","actorId","requestHash","number","businessDate","totalCents","discountCents","tenderedCents","changeCents","analyticsKnownCostCents","analyticsUncostedUnits")
    SELECT ${organizationId}::uuid, md5(${organizationId} || 'sale' || sequence)::uuid,
      ${branchId}::uuid, ${shiftId}::uuid, ${actorId}, repeat('0',64), -sequence,
      DATE '2026-01-01' + (sequence % 30), 1000, 0, 1000, 0, 450, 0
    FROM generate_series(${offset + 1}::int,${count + offset}::int) sequence
  `;
  await tx.$executeRaw`
    INSERT INTO "SaleLine" ("organizationId",id,"saleId",sku,"productName","unitName",factor,quantity,"unitPriceCents")
    SELECT ${organizationId}::uuid, md5(${organizationId} || 'line' || sequence)::uuid,
      md5(${organizationId} || 'sale' || sequence)::uuid,'DEMO-001','Producto ficticio','Unidad',1,1,1000
    FROM generate_series(${offset + 1}::int,${count + offset}::int) sequence
  `;
  await tx.$executeRaw`
    INSERT INTO "SaleAllocation" ("organizationId",id,"lineId","lotId",units,"unitCostCents")
    SELECT ${organizationId}::uuid, gen_random_uuid(), md5(${organizationId} || 'line' || sequence)::uuid, ${lotId}::uuid,1,450
    FROM generate_series(${offset + 1}::int,${count + offset}::int) sequence
  `;
}

try {
  await fixtures.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL application_name = 'operia-analytics-benchmark'`;
    await tx.$executeRaw`SET LOCAL statement_timeout = '40s'`;
    const actorId = "bench-" + randomUUID();
    await tx.$queryRaw`SELECT 1::int AS locked FROM pg_advisory_xact_lock(hashtextextended('operia:analytics-local-benchmark',0))`;
    await tx.$queryRaw`SELECT set_config('operia.user_id', ${actorId}, true)`;
    await tx.user.create({ data: { id: actorId, email: actorId + "@example.test", name: "Perfil ficticio de rendimiento" } });
    const org = await tx.organization.create({ data: { slug: actorId, name: "Empresa ficticia de rendimiento", founderId: actorId } });
    const organizationId = org.id;
    await tx.membership.create({ data: { organizationId, userId: actorId, role: "OWNER" } });
    await selectWorkspace(tx, organizationId);
    const branch = await tx.branch.create({ data: { organizationId, name: "Sucursal de prueba" } });
    const branchId = branch.id;
    const register = await tx.cashRegister.create({ data: { id: randomUUID(), organizationId, branchId, name: "Caja de prueba", kind: "RETAIL" } });
    const shiftId = randomUUID();
    await tx.cashShift.create({ data: { id: shiftId, organizationId, branchId, registerId: register.id, openedBy: actorId, openingCents: 0 } });
    const product = await tx.product.create({ data: { organizationId, sku: "DEMO-001", name: "Producto ficticio" } });
    const lot = await tx.lot.create({ data: { organizationId, branchId, productId: product.id, code: "DEMO", quantity: 0 } });
    const fixture = { organizationId, branchId, shiftId, lotId: lot.id, actorId };
    for (const [rows, append, prior] of [[10000,10000,0],[100000,90000,10000]] as const) {
      await tx.$executeRaw`RESET ROLE`;
      // This transaction is rolled back. Disable fixture-insert triggers so seeding does not dominate elapsed time.
      await tx.$executeRaw`SET LOCAL session_replication_role = replica`;
      await seed(tx, fixture, append, prior);
      await tx.$executeRaw`SET LOCAL session_replication_role = origin`;
      await tx.$executeRaw`ANALYZE "RetailSale", "SaleLine"`;
      await tx.$executeRaw`SET LOCAL ROLE operia_app`;
      const query = { branches: [branchId], from: "2026-01-01", to: "2026-01-30", channel: "all", comparison: "none" } as const;
      const readings = [];
      for (let turn = 0; turn < 4; turn += 1) {
        const start = performance.now();
        const data = await readAnalytics(tx, organizationId, { ...query, branches: [...query.branches] }, { fuel: false, credit: true });
        const elapsed = Math.round(performance.now() - start);
        assert.equal(data.sales.transactions, rows);
        assert.equal(data.sales.retailMarginCents, rows * 550);
        if (turn > 0) readings.push(elapsed);
      }
      const [plan] = await tx.$queryRaw<{ "QUERY PLAN": unknown }[]>`
        EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT count(*), sum("totalCents") FROM "RetailSale"
        WHERE "organizationId" = ${organizationId}::uuid AND "branchId" = ${branchId}::uuid
          AND "businessDate" BETWEEN DATE '2026-01-01' AND DATE '2026-01-30'
      `;
      const sql = plan?.["QUERY PLAN"] as { Plan: { "Node Type": string; Plans?: { "Node Type": string; "Index Name"?: string }[] }; "Execution Time": number }[];
      console.log(JSON.stringify({ rows, serviceMs: readings.sort((a, b) => a - b),
        summaryScan: sql?.[0].Plan.Plans?.map((item) => ({ operation: item["Node Type"], index: item["Index Name"] })),
        summaryExecutionMs: sql?.[0]["Execution Time"] }));
    }
    throw rollback;
  }, { timeout: 230_000 });
} catch (error) {
  if (error !== rollback) throw error;
} finally {
  await fixtures.$disconnect();
  await db.$disconnect();
  await authPool.end();
}
