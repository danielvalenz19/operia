import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import { asUser, authPool, db, selectWorkspace } from "@operia/database";
import type { Inventory, Workspace } from "@operia/contracts";
import { app } from "../src/app";
import { dateWindow } from "../src/inventory";

test("el día de inventario cambia a medianoche de Guatemala", () => {
  const before = dateWindow(new Date("2026-12-06T05:59:59Z"));
  const after = dateWindow(new Date("2026-12-06T06:00:00Z"));
  assert.equal(before.today, "2026-12-05");
  assert.equal(after.today, "2026-12-06");
  assert.equal(after.horizon.toISOString().slice(0, 10), "2027-01-05");
});

test("cuentas, alta concurrente de empresa, lotes y aislamiento", async () => {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}`;
  const runId = randomUUID().slice(0, 12);
  const origin = new URL(process.env.BETTER_AUTH_URL!).origin;

  async function send(path: string, data?: object, cookie?: string) {
    const headers = new Headers({ origin });
    if (cookie) headers.set("Cookie", cookie);
    if (data) headers.set("Content-Type", "application/json");
    return fetch(base + path, { headers, method: data ? "POST" : "GET", body: data && JSON.stringify(data) });
  }

  async function register(label: string) {
    const response = await send("/api/auth/sign-up/email", {
      name: `Usuario de prueba ${label}`,
      email: `${runId}-${label}@example.test`,
      password: "clave-generada-para-pruebas",
    });
    assert.equal(response.status, 200, await errorText(response));
    const session = response.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
    assert.ok(session);
    const { user } = await response.json() as { user: { id: string } };
    return { session, id: user.id };
  }

  function errorText(response: Response) {
    return response.ok ? undefined : response.clone().text();
  }

  try {
    assert.equal((await send("/api/v1/health")).status, 200);
    const orgPath = "/api/v1/organizations";
    assert.equal((await send(orgPath)).status, 401);
    const [first, second] = await Promise.all([register("a"), register("b")]);
    const data = { name: "Farmacia prueba A", slug: `farmacia-a-${runId}` };
    const duplicates = await Promise.all([send(orgPath, data, first.session), send(orgPath, data, first.session)]);
    assert.deepEqual(duplicates.map((response) => response.status).sort(), [200, 201]);
    const firstSpace = await duplicates[0].json() as Workspace;
    assert.deepEqual(await duplicates[1].json(), firstSpace);
    assert.equal((await send(orgPath, data, second.session)).status, 409);
    const secondResponse = await send(orgPath, { name: "Farmacia prueba B", slug: `farmacia-b-${runId}` }, second.session);
    assert.equal(secondResponse.status, 201, await errorText(secondResponse));
    const secondSpace = await secondResponse.json() as Workspace;
    assert.deepEqual(await (await send(orgPath, undefined, second.session)).json(), { organizations: [secondSpace] });

    const firstLots = `${orgPath}/${firstSpace.slug}/lots`;
    const secondLots = `${orgPath}/${secondSpace.slug}/lots`;
    const empty = await (await send(firstLots, undefined, first.session)).json() as Inventory;
    assert.equal(empty.branches.length, 1);
    assert.equal(empty.total, 0);
    const other = await (await send(secondLots, undefined, second.session)).json() as Inventory;
    const receipt = { sku: "SKU-01", product: "Gasa estéril", branchId: empty.branches[0].id, code: "LOTE-01", expiresAt: "2000-01-01", quantity: 12 };
    const receive = await send(firstLots, receipt, first.session);
    assert.equal(receive.status, 201, await errorText(receive));
    assert.equal((await send(firstLots, receipt, first.session)).status, 409);
    assert.equal((await send(firstLots, { ...receipt, branchId: other.branches[0].id }, first.session)).status, 404);
    assert.equal((await send(firstLots, undefined, second.session)).status, 404);
    assert.equal((await send(firstLots, receipt, second.session)).status, 404);

    const filtered = await (await send(`${firstLots}?q=GASA&status=expired`, undefined, first.session)).json() as Inventory;
    assert.equal(filtered.total, 1);
    assert.equal(filtered.lots[0].quantity, 12);
    assert.equal(filtered.lots[0].status, "expired");
    const lotId = filtered.lots[0].id;
    const detail = await (await send(`${firstLots}/${lotId}`, undefined, first.session)).json();
    assert.equal(detail.movements.length, 1);
    assert.equal(detail.movements[0].quantity, 12);
    assert.equal((await send(`${secondLots}/${lotId}`, undefined, second.session)).status, 404);
    assert.equal((await (await send(`${firstLots}?status=current`, undefined, first.session)).json() as Inventory).total, 0);
    assert.equal((await (await send(secondLots, undefined, second.session)).json() as Inventory).total, 0);
    assert.equal(await asUser(first.id, async (tx) => {
      await selectWorkspace(tx, firstSpace.id);
      return tx.stockMovement.count();
    }), 1);
    assert.equal(await asUser(second.id, async (tx) => {
      await selectWorkspace(tx, firstSpace.id);
      return tx.lot.count();
    }), 0);
    assert.equal(await db.lot.count(), 0);
  } finally {
    server.close();
    await once(server, "close");
    await db.$disconnect();
    await authPool.end();
  }
});
