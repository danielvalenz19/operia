import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import { asUser, authPool, db, selectWorkspace } from "@operia/database";
import { fuelAmounts } from "@operia/contracts";
import { app } from "../src/app";
import { dateWindow } from "../src/inventory";

test("calcula centavos con galones fraccionarios", () => {
  assert.deepEqual(fuelAmounts(3001, 1550, 86), { gross: 4652, discount: 133, total: 4519 });
});

test("precios por estación, crédito opcional, cobros e integridad de los saldos", async () => {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const addr = server.address();
  assert.ok(addr && typeof addr !== "string");
  const base = `http://127.0.0.1:${addr.port}`;
  const origin = new URL(process.env.BETTER_AUTH_URL!).origin;
  const run = randomUUID().slice(0, 8);
  const orgs = "/api/v1/organizations";

  async function send(path: string, payload?: object, cookie?: string) {
    const headers = { origin, ...(cookie && { cookie }), ...(payload && { "content-type": "application/json" }) };
    return fetch(base + path, { headers, method: payload ? "POST" : "GET", body: payload && JSON.stringify(payload) });
  }

  async function json(response: Response, status = 200) {
    assert.equal(response.status, status, response.ok ? undefined : await response.clone().text());
    return response.json();
  }

  async function company(suffix: string) {
    const email = `combustible-${suffix}-${run}@example.test`;
    const registration = await send("/api/auth/sign-up/email", { email, name: "Usuario prueba", password: "contraseña-pruebas-local" });
    const { user } = await json(registration);
    const cookie = registration.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
    const org = await json(await send(orgs, { slug: `estacion-${suffix}-${run}`, name: `Estación ${suffix}` }, cookie), 201);
    return { org, cookie, user, fuel: `${orgs}/${org.slug}/fuel` };
  }

  try {
    const first = await company("uno");
    const second = await company("dos");
    const { fuel, cookie } = first;
    assert.equal((await send(fuel, undefined, cookie)).status, 403);
    for (const member of [first, second]) {
      await json(await send(`${orgs}/${member.org.slug}/operations/capabilities`, {
        id: randomUUID(), capability: "FUEL_MANAGEMENT", enabled: true,
      }, member.cookie));
    }
    const { branchId } = await json(await send(fuel, undefined, cookie));
    assert.equal((await send(`${fuel}/prices`, { branchId, fuel: "REGULAR", priceCents: 3000, effectiveOn: dateWindow().today }, cookie)).status, 409);
    await json(await send(`${fuel}/settings`, { creditEnabled: false }, cookie));
    assert.equal((await send(`${fuel}/customers`, { name: "Flotilla", creditCents: 100000, termsDays: 15 }, cookie)).status, 409);
    await json(await send(`${fuel}/settings`, { creditEnabled: true }, cookie));
    const { id: customerId } = await json(await send(`${fuel}/customers`, { name: "Flotilla", creditCents: 90000, termsDays: 15 }, cookie), 201);
    await asUser(first.user.id, async (tx) => {
      await selectWorkspace(tx, first.org.id);
      const linked = await tx.fuelCustomer.findUniqueOrThrow({
        where: { organizationId_id: { organizationId: first.org.id, id: customerId } },
        include: { customer: true },
      });
      assert.equal(linked.customer?.name, "Flotilla");
    });
    const legacy = await asUser(first.user.id, async (tx) => {
      await selectWorkspace(tx, first.org.id);
      const account = await tx.fuelCustomer.create({
        data: { organizationId: first.org.id, name: "Flotilla histórica", creditCents: 1000, termsDays: 15 },
        select: { id: true, customerId: true },
      });
      const contact = await tx.customer.create({
        data: { organizationId: first.org.id, id: randomUUID(), name: "Flotilla histórica", createdBy: first.user.id },
        select: { id: true },
      });
      assert.equal(account.customerId, null);
      return { account, contact };
    });
    const linkPath = `${fuel}/customers/${legacy.account.id}/link`;
    assert.equal((await send(linkPath, { customerId: legacy.contact.id }, second.cookie)).status, 404);
    for (let attempt = 0; attempt < 2; attempt++) {
      assert.equal((await json(await send(linkPath, { customerId: legacy.contact.id }, cookie))).customerId, legacy.contact.id);
    }
    const { id: anotherBranch } = await json(await send(`${fuel}/stations`, { name: "Estación Norte" }, cookie), 201);

    const current = dateWindow();
    const previousDay = new Date(current.start);
    previousDay.setUTCDate(previousDay.getUTCDate() - 1);
    const old = await asUser(first.user.id, async (tx) => {
      await selectWorkspace(tx, first.org.id);
      return tx.fuelPrice.create({
        data: { organizationId: first.org.id, branchId, fuel: "REGULAR", effectiveOn: previousDay, priceCents: 3000, authorizedBy: first.user.id },
        select: { id: true },
      });
    });
    const active = await json(await send(`${fuel}?branch=${branchId}`, undefined, cookie));
    assert.equal(active.prices[0].id, old.id);
    assert.equal((await json(await send(`${fuel}?branch=${anotherBranch}`, undefined, cookie))).prices.length, 0);

    const dispatch = { id: randomUUID(), branchId, fuel: "REGULAR", expectedPriceId: old.id, milliGallons: 10000, type: "CREDIT", customerId };
    const firstSale = await json(await send(`${fuel}/dispatches`, dispatch, cookie));
    assert.equal(firstSale.totalCents, 30000);

    const tomorrow = new Date(current.start);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    await json(await send(`${fuel}/prices`, { branchId, fuel: "REGULAR", priceCents: 3400, effectiveOn: tomorrow.toISOString().slice(0, 10) }, cookie), 201);
    assert.equal((await json(await send(`${fuel}?branch=${branchId}`, undefined, cookie))).prices[0].id, old.id);

    const price = await json(await send(`${fuel}/prices`, { branchId, fuel: "REGULAR", priceCents: 3200, effectiveOn: current.today }, cookie), 201);
    const priceRetry = await json(await send(`${fuel}/prices`, { branchId, fuel: "REGULAR", priceCents: 3200, effectiveOn: current.today }, cookie));
    assert.equal(priceRetry.id, price.id);
    assert.equal((await send(`${fuel}/dispatches`, { ...dispatch, id: randomUUID() }, cookie)).status, 409);
    assert.equal((await json(await send(`${fuel}/dispatches`, dispatch, cookie))).totalCents, 30000);

    const secondSale = await json(await send(`${fuel}/dispatches`, { ...dispatch, id: randomUUID(), expectedPriceId: price.id }, cookie));
    assert.equal(secondSale.totalCents, 32000);
    assert.equal((await send(`${fuel}/dispatches`, { ...dispatch, id: randomUUID(), expectedPriceId: price.id }, cookie)).status, 409);
    const cash = await json(await send(`${fuel}/dispatches`, {
      ...dispatch, id: randomUUID(), expectedPriceId: price.id, type: "CASH", customerId: undefined, discountPerGallonCents: 100,
    }, cookie));
    assert.equal(cash.totalCents, 31000);
    assert.equal(cash.outstandingCents, 0);
    for (let number = 0; number < 24; number++) {
      await json(await send(`${fuel}/dispatches`, {
        ...dispatch, id: randomUUID(), expectedPriceId: price.id, type: "CASH", customerId: undefined,
      }, cookie));
    }
    const recent = await json(await send(`${fuel}?branch=${branchId}`, undefined, cookie));
    assert.equal(recent.recent.length, 25);
    assert.equal(recent.hasMoreDispatches, true);
    const receipt = { id: randomUUID(), branchId, fuel: "REGULAR", businessDate: current.today, milliGallons: 500125, supplier: "Proveedor local", totalCostCents: 1200000 };
    assert.deepEqual(await json(await send(`${fuel}/receipts`, receipt, cookie), 201), { id: receipt.id });
    assert.deepEqual(await json(await send(`${fuel}/receipts`, receipt, cookie)), { id: receipt.id });
    assert.equal((await send(`${fuel}/receipts`, { ...receipt, milliGallons: 300000 }, cookie)).status, 409);
    assert.equal((await send(`${fuel}/receipts`, { ...receipt, id: randomUUID(), businessDate: tomorrow.toISOString().slice(0, 10) }, cookie)).status, 400);
    assert.equal((await send(`${fuel}/receipts`, { ...receipt, id: randomUUID() }, second.cookie)).status, 404);
    const stationMovements = (await json(await send(`${fuel}?branch=${branchId}`, undefined, cookie))).movements;
    assert.deepEqual(stationMovements.volumes[0], { fuel: "REGULAR", received: 500125, dispensed: 270000 });
    assert.equal(stationMovements.receipts.length, 1);
    const state = { id: randomUUID(), branchId, fuel: "REGULAR", businessDate: current.today, previousRevision: 0,
      received: 500125, dispatched: 270000, tanks: [{ name: "T-1", opening: 100000, closing: 330125 }],
      meters: [{ name: "S-1", opening: 1000000, closing: 1270000 }] };
    assert.equal((await send(`${fuel}/closings`, { ...state, dispatched: 0 }, cookie)).status, 409);
    assert.equal((await send(`${fuel}/closings`, state, second.cookie)).status, 404);
    assert.equal((await json(await send(`${fuel}/closings`, state, cookie))).revision, 1);
    assert.equal((await json(await send(`${fuel}/closings`, state, cookie))).revision, 1);
    assert.equal((await send(`${fuel}/closings`, { ...state, id: randomUUID(), previousRevision: 1 }, cookie)).status, 422);
    assert.equal((await json(await send(`${fuel}/closings`, { ...state, id: randomUUID(), previousRevision: 1, reason: "Revisión de lecturas" }, cookie))).revision, 2);

    const otherStation = (await json(await send(`${fuel}?branch=${anotherBranch}`, undefined, cookie))).movements;
    assert.deepEqual(otherStation.volumes[0], { fuel: "REGULAR", received: 0, dispensed: 0 });
    const yesterday = (await json(await send(`${fuel}?branch=${branchId}&day=${previousDay.toISOString().slice(0, 10)}`, undefined, cookie))).movements;
    assert.equal(yesterday.receipts.length, 0);
    assert.equal(yesterday.volumes[0].dispensed, 0);
    const history = await json(await send(`${fuel}?branch=${branchId}&dispatchPage=2`, undefined, cookie));
    assert.equal(history.recent.length, 2);
    assert.equal(history.hasMoreDispatches, false);
    assert.ok(history.recent.some((item: { id: string }) => item.id === firstSale.id));


    const payment = { id: randomUUID(), dispatchId: firstSale.id, amountCents: 20000 };
    const concurrent = await Promise.all([
      send(`${fuel}/payments`, payment, cookie),
      send(`${fuel}/payments`, { ...payment, id: randomUUID() }, cookie),
    ]);
    assert.deepEqual(concurrent.map((response) => response.status).sort(), [200, 409]);
    const winner = await concurrent.find((response) => response.ok)!.json();
    assert.equal((await send(`${fuel}/payments`, { ...payment, id: winner.id }, cookie)).status, 200);

    await json(await send(`${fuel}/settings`, { creditEnabled: false }, cookie));
    const statementPath = `${fuel}/customers/${customerId}/statement`;
    const statement = await json(await send(statementPath, undefined, cookie));
    assert.equal(statement.count, 2);
    assert.equal(statement.dispatches.reduce((sum: number, item: { outstandingCents: number }) => sum + item.outstandingCents, 0), 42000);
    const original = statement.dispatches.find((item: { id: string }) => item.id === firstSale.id);
    assert.equal(original.unitPriceCents, 3000);
    assert.equal(original.payments.length, 1);
    assert.equal((await send(statementPath, undefined, second.cookie)).status, 404);
    assert.equal((await send(`${second.fuel}/customers/${customerId}/statement`, undefined, second.cookie)).status, 404);
    const ops = `${orgs}/${first.org.slug}/operations`;
    const analyticSlice = { from: current.today, to: current.today, branches: [branchId], comparison: "none" };
    const fuelOnly = await json(await send(`${ops}/analytics/query`, { ...analyticSlice, channel: "fuel" }, cookie));
    assert.ok(fuelOnly.sales.netCents >= 62000);
    assert.ok(fuelOnly.sales.fuelMilliGallons >= 20000);
    assert.equal(fuelOnly.sales.retailMarginCents, null);
    await json(await send(`${ops}/catalog/import`, { id: randomUUID(), branchId, rows: [{
      sku: "CONVENIENCIA-PRUEBA", name: "Producto de conveniencia ficticio", priceCents: 1000, trackLots: false,
      opening: { quantity: 1, costCents: 400 },
    }] }, cookie));
    const storeProduct = (await json(await send(`${ops}/catalog?q=CONVENIENCIA-PRUEBA`, undefined, cookie))).products[0];
    const storeShift = { id: randomUUID(), branchId, openingCents: 0 };
    await json(await send(`${ops}/cash/open`, storeShift, cookie));
    await json(await send(`${ops}/sales`, { id: randomUUID(), branchId, shiftId: storeShift.id,
      items: [{ productId: storeProduct.id, quantity: 1, expectedCents: 1000 }],
      payments: [{ method: "CASH", amountCents: 1000 }], tenderedCents: 1000,
    }, cookie));
    const combined = await json(await send(`${ops}/analytics/query`, analyticSlice, cookie));
    assert.equal(combined.sales.netCents, fuelOnly.sales.netCents + 1000);
    assert.equal(combined.sales.fuelMilliGallons, fuelOnly.sales.fuelMilliGallons);
    assert.equal(combined.sales.retailMarginCents, 600);
    assert.equal(combined.collectionsCents, 20000);
    assert.equal(await db.fuelDispatch.count(), 0);
    assert.equal(await db.fuelReceipt.count(), 0);
  } finally {
    server.close();
    await once(server, "close");
    await db.$disconnect();
    await authPool.end();
  }
});
