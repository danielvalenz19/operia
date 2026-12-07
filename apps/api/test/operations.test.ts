import assert from "node:assert/strict";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import { asUser, authPool, db, selectWorkspace } from "@operia/database";
import { app } from "../src/app";

test("catálogo, recepción, FEFO, ventas concurrentes, devoluciones y arqueo", async () => {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}`;
  const origin = new URL(process.env.BETTER_AUTH_URL!).origin;
  const suffix = randomUUID().slice(0, 8);
  let cookie = "";

  async function send(path: string, payload?: object) {
    return fetch(base + path, {
      method: payload === undefined ? "GET" : "POST",
      headers: { origin, ...(payload && { "Content-Type": "application/json" }), ...(cookie && { cookie }) },
      body: payload && JSON.stringify(payload),
    });
  }

  async function json(response: Response, status = 200) {
    assert.equal(response.status, status, response.ok ? undefined : await response.clone().text());
    return response.json();
  }

  try {
    const registration = await send("/api/auth/sign-up/email", { name: "Operaciones de prueba", email: `ops-${suffix}@example.test`, password: "contraseña-pruebas-local" });
    const { user } = await json(registration);
    cookie = registration.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
    const organization = await json(await send("/api/v1/organizations", { name: "Operaciones prueba", slug: `operaciones-${suffix}` }), 201);
    const org = `/api/v1/organizations/${organization.slug}`;
    const ops = `${org}/operations`;
    const original = await json(await send(`${org}/lots`));
    const branchId = original.branches[0].id;

    const item = { sku: "gasa-01", name: "Gasa de prueba", priceCents: 1000, minimumStock: 2 };
    const duplicate = { id: randomUUID(), rows: [item, { ...item, sku: "GASA-01" }] };
    assert.equal((await json(await send(`${ops}/catalog/import/preview`, duplicate))).issues.length, 2);
    const batch = { id: randomUUID(), rows: [item] };
    assert.equal((await json(await send(`${ops}/catalog/import`, batch))).created, 1);
    assert.equal((await json(await send(`${ops}/catalog/import`, batch))).created, 1);
    const products = (await json(await send(`${ops}/catalog`))).products;
    assert.equal(products.length, 1);
    const productId = products[0].id;
    const presentation = await json(await send(`${ops}/catalog/presentations`, { productId, name: "Caja", barcode: "P001", baseUnits: 12, priceCents: 11000 }), 201);
    const supplier = await json(await send(`${ops}/suppliers`, { name: "Distribuidor de prueba" }), 201);
    const purchase = { id: randomUUID(), branchId, supplierId: supplier.id, document: "F-001", items: [
      { productId, lot: "VENCIDO", expiresOn: "2000-01-01", quantity: 9, unitCostCents: 200 },
      { productId, lot: "FEFO-1", expiresOn: "2090-01-01", quantity: 7, unitCostCents: 300 },
      { productId, lot: "FEFO-2", expiresOn: "2091-01-01", quantity: 6, unitCostCents: 400 },
    ] };
    assert.equal((await json(await send(`${ops}/purchases`, purchase), 201)).id, purchase.id);
    assert.equal((await json(await send(`${ops}/purchases`, purchase), 201)).id, purchase.id);
    assert.equal((await json(await send(`${ops}/catalog?branch=${branchId}&q=P001`))).products[0].available, 13);

    const shift = { id: randomUUID(), branchId, openingCents: 5000 };
    await json(await send(`${ops}/cash/open`, shift));
    const box = { id: randomUUID(), branchId, shiftId: shift.id, items: [
      { productId, presentationId: presentation.id, quantity: 1, expectedCents: 11000 },
    ], payments: [{ method: "CARD", amountCents: 6000, reference: "tarjeta-demo" }, { method: "CASH", amountCents: 5000 }], tenderedCents: 5500 };
    assert.equal((await json(await send(`${ops}/sales`, box))).changeCents, 500);
    assert.equal((await json(await send(`${ops}/sales`, box))).id, box.id);
    const lots = (await json(await send(`${org}/lots`))).lots;
    assert.deepEqual(Object.fromEntries(lots.map((lot: { code: string; quantity: number }) => [lot.code, lot.quantity])), { VENCIDO: 9, "FEFO-1": 0, "FEFO-2": 1 });

    const unit = { branchId, shiftId: shift.id, items: [{ productId, quantity: 1, expectedCents: 1000 }], payments: [{ method: "CASH", amountCents: 1000 }] };
    const candidates = await Promise.all([send(`${ops}/sales`, { ...unit, id: randomUUID() }), send(`${ops}/sales`, { ...unit, id: randomUUID() })]);
    assert.deepEqual(candidates.map((response) => response.status).sort(), [200, 409]);
    const sale = await candidates.find((response) => response.ok)!.json();
    await json(await send(`${ops}/sales/returns`, { id: randomUUID(), saleId: sale.id, shiftId: shift.id, reason: "Devolución de prueba" }));
    assert.equal((await json(await send(`${ops}/catalog?branch=${branchId}`))).products[0].available, 0);
    assert.equal((await json(await send(`${ops}/sales/${sale.id}`))).returned, true);

    const ledger = await json(await send(`${ops}/stock/movements?branch=${branchId}`));
    assert.ok(ledger.movements.some((row: { kind: string }) => row.kind === "SALE_RETURN"));
    const cash = await json(await send(`${ops}/cash?branch=${branchId}`));
    assert.equal(cash.current.expectedCents, 10000);
    const close = { id: randomUUID(), shiftId: shift.id, countedCents: 10000 };
    assert.equal((await json(await send(`${ops}/cash/close`, close))).differenceCents, 0);
    assert.equal((await json(await send(`${ops}/cash/close`, close))).differenceCents, 0);
    assert.equal((await json(await send(`${ops}/cash?branch=${branchId}`))).current, null);
    const nextProduct = await json(await send(`${ops}/catalog/products`, {
      name: "Artículo sin lote", sku: "S-01", priceCents: 1000, trackLots: false,
    }), 201);
    const newBranch = await json(await send(`${ops}/branches`, { name: "Sucursal norte" }), 201);
    const order = await json(await send(`${ops}/orders`, { id: randomUUID(), branchId, supplierId: supplier.id, document: "OC-001",
      items: [{ productId: nextProduct.id, quantity: 6, unitCostCents: 100 }] }), 201);
    await json(await send(`${ops}/orders/${order.id}/state`, { action: "APPROVE" }));
    const orderDetails = (await json(await send(`${ops}/orders`))).orders[0];
    for (const [number, qty] of [["R-1", 2], ["R-2", 4]] as const) {
      await json(await send(`${ops}/purchases`, {
        id: randomUUID(), orderId: order.id, branchId, supplierId: supplier.id, document: number,
        items: [{ orderLineId: orderDetails.lines[0].id, productId: nextProduct.id, quantity: qty, unitCostCents: 100 }],
      }), 201);
      const status = (await json(await send(`${ops}/orders`))).orders[0].state;
      assert.equal(status, qty === 2 ? "PARTIALLY_RECEIVED" : "RECEIVED");
    }

    const general = (await json(await send(`${org}/lots?q=S-01`))).lots[0];
    assert.equal(general.expiresAt, null);
    const move = { id: randomUUID(), lotId: general.id, destinationId: newBranch.id, quantity: 3, reason: "Abastecer el punto de venta" };
    await json(await send(`${ops}/stock/transfers`, move));
    assert.equal((await json(await send(`${ops}/stock/transfers`))).transfers[0].status, "IN_TRANSIT");
    assert.equal((await json(await send(`${org}/lots?branch=${newBranch.id}`))).total, 0);
    assert.equal((await send(`${ops}/stock/transfers/receive`, { id: randomUUID(), transferId: move.id, received: 2 })).status, 400);
    await json(await send(`${ops}/stock/transfers/receive`, { id: randomUUID(), transferId: move.id, received: 2, note: "Una unidad faltante" }));
    assert.equal((await json(await send(`${ops}/stock/transfers`))).transfers[0].status, "DISCREPANCY");
    assert.equal((await json(await send(`${org}/lots?branch=${newBranch.id}`))).lots[0].quantity, 2);
    const activity = (await json(await send(`${ops}/activity`))).activity;
    const event = activity.find((item: { kind: string }) => item.kind === "TRANSFER_RECEIVED");
    assert.equal(event.read, false);
    await json(await send(`${ops}/activity/${event.id}/read`, {}));
    assert.ok((await json(await send(`${ops}/activity`))).activity.some((item: { id: string; read: boolean }) => item.id === event.id && item.read));

    const nextShift = { id: randomUUID(), branchId, openingCents: 5000 };
    await json(await send(`${ops}/cash/open`, nextShift));
    const partial = await json(await send(`${ops}/sales`, {
      id: randomUUID(), branchId, shiftId: nextShift.id, items: [{ productId: nextProduct.id, quantity: 2, expectedCents: 1000 }],
      payments: [{ method: "CASH", amountCents: 1999 }], discountCents: 1, discountReason: "Precio piloto",
    }));
    for (const [returned, refund] of [[1, 1000], [2, 1999]] as const) {
      await json(await send(`${ops}/sales/returns`, {
        id: randomUUID(), saleId: partial.id, shiftId: nextShift.id, reason: "Unidad devuelta",
        items: [{ lineId: partial.items[0].id, quantity: 1 }],
      }));
      const ticket = await json(await send(`${ops}/sales/${partial.id}`));
      assert.equal(ticket.items[0].returned, returned);
      assert.equal(ticket.returnedCents, refund);
      assert.equal(ticket.returned, returned === 2);
    }

    await json(await send(`${ops}/settings`, { legalName: "Comercio de prueba", taxId: "1234567", sector: "PHARMACY", certifier: "DIGIFACT", requestedPlan: "COMMERCIAL" }));
    await json(await send(`${ops}/integrations/fel/prepare`, { saleId: box.id, recipient: "Consumidor prueba", recipientId: "CF" }), 201);
    assert.equal((await json(await send(`${ops}/integrations`))).preparations[0].saleId, box.id);

    const signingKey = randomBytes(32);
    process.env.OPERIA_RECURRENTE_WEBHOOK_SECRET = `whsec_${signingKey.toString("base64")}`;
    process.env.OPERIA_RECURRENTE_SANDBOX_ID = "sandbox_test_fixture";
    const checkoutId = `ch_${randomBytes(6).toString("hex")}`;
    await asUser(user.id, async (tx) => {
      await selectWorkspace(tx, organization.id);
      await tx.billingAttempt.create({ data: { organizationId: organization.id, attemptId: randomUUID(), plan: "COMMERCIAL", amountCents: 30000,
        state: "OPEN", checkoutId, checkoutUrl: "https://app.recurrente.com/checkout-session/test" } });
    });
    const sender = async (amount: number, signed: boolean, delivery: string) => {
      const payload = JSON.stringify({ id: "in_" + checkoutId.slice(3), event_type: "intent.succeeded", status: "succeeded", sandbox_id: "sandbox_test_fixture",
        currency: "GTQ", amount_in_cents: amount, checkout: { id: checkoutId, live_mode: false } });
      const timestamp = String(Math.floor(Date.now() / 1000));
      const signature = createHmac("sha256", signingKey).update(`${delivery}.${timestamp}.${payload}`).digest("base64");
      return fetch(base + "/api/v1/integrations/recurrente/webhook", { method: "POST", body: payload,
        headers: { "Content-Type": "application/json", "svix-id": delivery, "svix-timestamp": timestamp, "svix-signature": signed ? `v1,${signature}` : "v1,incorrecta" } });
    };
    assert.equal((await sender(30000, false, `msg_${suffix}`)).status, 401);
    assert.equal((await sender(100, true, `msg_${suffix}`)).status, 202);
    assert.equal((await sender(30000, true, `msg_${suffix}`)).status, 200);
    assert.equal((await sender(30000, true, `msg_${suffix}`)).status, 200);
    assert.equal((await json(await send(`${ops}/integrations`))).billing.state, "VERIFIED");
    assert.equal(await db.retailSale.count(), 0);
  } finally {
    server.close();
    await once(server, "close");
    await db.$disconnect();
    await authPool.end();
  }
});
