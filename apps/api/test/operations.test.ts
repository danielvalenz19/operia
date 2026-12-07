import assert from "node:assert/strict";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import { asUser, authPool, db, selectWorkspace } from "@operia/database";
import { app } from "../src/app";

function authenticatorCode(uri: string) {
  const secret = new URL(uri).searchParams.get("secret");
  assert.ok(secret);
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = [...secret.replace(/=+$/, "").toUpperCase()].map((char) => alphabet.indexOf(char).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((bit) => parseInt(bit, 2)));
  const time = Buffer.alloc(8);
  time.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const hash = createHmac("sha1", key).update(time).digest();
  const offset = hash[hash.length - 1] & 15;
  return String((hash.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(6, "0");
}

test("catálogo, recepción, FEFO, ventas concurrentes, devoluciones y arqueo", async (testContext) => {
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
    const subscriptionId = `su_${checkoutId.slice(3)}`;
    const sender = async (amount: number, signed: boolean, delivery: string) => {
      const payload = JSON.stringify({ id: "in_" + checkoutId.slice(3), event_type: "intent.succeeded", status: "succeeded", sandbox_id: "sandbox_test_fixture",
        currency: "GTQ", amount_in_cents: amount, checkout: { id: checkoutId, live_mode: false }, subscription: { id: subscriptionId } });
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
    assert.equal((await json(await send(`${ops}/integrations`))).billing.subscriptionId, subscriptionId);
    process.env.OPERIA_BILLING_TEST_ORG = organization.slug;
    process.env.OPERIA_RECURRENTE_TEST_KEY = "sk_test_ficticia_local";
    const liveCheckout = `ch_live${suffix}`;
    const liveSubscription = `su_live${suffix}`;
    let providerState = "active";
    const actualFetch = globalThis.fetch;
    testContext.mock.method(globalThis, "fetch", (url: string, options?: RequestInit) => {
      if (url === `https://app.recurrente.com/api/subscriptions/${subscriptionId}`) {
        return Promise.resolve(Response.json({ id: subscriptionId, checkout: { id: checkoutId }, status: "past_due",
          current_period_end: "2090-01-01T12:00:00Z", next_payment_attempt_at: "2090-01-02T12:00:00Z" }));
      }
      if (url === "https://app.recurrente.com/api/test") return Promise.resolve(Response.json({ environment: "live" }));
      if (url === "https://app.recurrente.com/api/checkouts") {
        assert.equal(JSON.parse(String(options?.body)).items[0].amount_in_cents, 45000);
        return Promise.resolve(Response.json({ id: liveCheckout, checkout_url: "https://app.recurrente.com/checkout/local-fixture" }));
      }
      if (url === `https://app.recurrente.com/api/subscriptions/${liveSubscription}`) {
        return Promise.resolve(Response.json({ id: liveSubscription, checkout: { id: liveCheckout }, status: providerState,
          current_period_end: "2090-02-01T12:00:00Z" }));
      }
      assert.ok(!url.startsWith("https://app.recurrente.com/"), "Los proveedores de prueba deben quedar simulados.");
      return actualFetch(url, options);
    });
    await json(await send(`${ops}/integrations/billing/subscription`, {}));
    const subscription = (await json(await send(`${ops}/integrations`))).billing;
    assert.equal(subscription.subscriptionStatus, "past_due");
    assert.equal(subscription.nextPaymentAttemptAt, "2090-01-02T12:00:00.000Z");
    const crmContact = { id: randomUUID(), name: "Contacto piloto", email: "ventas@example.test", phone: "22334455" };
    const created = await json(await send(`${ops}/crm/customers`, crmContact));
    assert.equal((await json(await send(`${ops}/crm/customers`, crmContact))).id, created.id);
    assert.equal((await send(`${ops}/crm/customers`, { ...crmContact, id: randomUUID() })).status, 409);
    assert.equal((await json(await send(`${ops}/crm/customers?q=22334455`))).records[0].phone, "+50222334455");
    const opportunity = await json(await send(`${ops}/crm/opportunities`, { id: randomUUID(), customerId: crmContact.id, title: "Solicitud inicial" }));
    await json(await send(`${ops}/crm/opportunities/stage`, { id: randomUUID(), opportunityId: opportunity.id, version: 1, stage: "FOLLOW_UP" }));
    assert.equal((await send(`${ops}/crm/opportunities/stage`, { id: randomUUID(), opportunityId: opportunity.id, version: 1, stage: "LOST" })).status, 409);
    assert.equal(await db.customer.count(), 0);

    process.env.OPERIA_LIVE_BILLING = "true";
    process.env.OPERIA_ENFORCE_LIVE_PLANS = "true";
    process.env.OPERIA_RECURRENTE_LIVE_KEY = "sk_live_fixture";
    process.env.OPERIA_RECURRENTE_LIVE_WEBHOOK_SECRET = process.env.OPERIA_RECURRENTE_WEBHOOK_SECRET;
    await json(await send(`${ops}/settings`, { sector: "PHARMACY", requestedPlan: "CONNECT" }));
    assert.equal((await send(`${ops}/crm/customers`)).status, 403);
    const liveCreated = await json(await send(`${ops}/integrations/billing/live/start`, {}), 201);
    assert.equal(liveCreated.state, "OPEN");
    const paid = { event_type: "intent.succeeded", status: "succeeded", id: `in_live${suffix}`, currency: "GTQ",
      checkout: { id: liveCheckout, live_mode: true }, amount_in_cents: 45000, subscription: { id: liveSubscription } };
    const sendLive = (event: object, name: string) => {
      const body = JSON.stringify(event);
      const id = `msg_live_${suffix}_${name}`;
      const timestamp = String(Math.floor(Date.now() / 1000));
      const signature = createHmac("sha256", signingKey).update(`${id}.${timestamp}.${body}`).digest("base64");
      return fetch(base + "/api/v1/integrations/recurrente/live", { method: "POST", body, headers: {
        "content-type": "application/json", "svix-id": id, "svix-timestamp": timestamp, "svix-signature": `v1,${signature}`,
      } });
    };
    assert.equal((await sendLive({ ...paid, amount_in_cents: 5 }, "wrongAmount")).status, 202);
    assert.equal((await sendLive({ ...paid, sandbox_id: "sandbox_test_fixture" }, "wrongMode")).status, 403);
    assert.equal((await sendLive(paid, "paid")).status, 200);
    assert.equal((await sendLive(paid, "paid")).status, 200);
    assert.equal((await json(await send(`${ops}/integrations/billing/live`))).subscription.state, "active");
    assert.equal((await send(`${ops}/crm/customers`)).status, 200);
    assert.equal((await sendLive(paid, "renewed")).status, 200);
    providerState = "past_due";
    assert.equal((await sendLive({ id: liveSubscription, event_type: "subscription.past_due" }, "late")).status, 200);
    assert.equal((await send(`${ops}/crm/customers`)).status, 403);

    providerState = "cancelled";
    assert.equal((await sendLive({ id: liveSubscription, event_type: "subscription.cancel" }, "cancelled")).status, 200);
    assert.equal((await json(await send(`${ops}/integrations/billing/live`))).subscription.state, "cancelled");

    const supportId = randomUUID();
    await json(await send(`${ops}/support`, { id: supportId, priority: "HIGH", subject: "Impresora de prueba", description: "Detalle privado ficticio." }), 201);
    assert.equal((await send("/api/v1/platform/support/access")).status, 403);
    process.env.OPERIA_SUPPORT_USER_IDS = user.id;
    await authPool.query('UPDATE "user" SET "emailVerified" = true WHERE id = $1', [user.id]);
    assert.equal((await json(await send("/api/v1/platform/support/access"))).enrolled, false);
    assert.equal((await send("/api/v1/platform/support/inbox", { code: "000000" })).status, 403);
    const enrollment = await json(await send("/api/auth/two-factor/enable", { password: "contraseña-pruebas-local" }));
    const activate = await send("/api/auth/two-factor/verify-totp", { code: authenticatorCode(enrollment.totpURI) });
    await json(activate);
    cookie = activate.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
    assert.equal((await json(await send("/api/v1/platform/support/access"))).enrolled, true);
    const support = await json(await send("/api/v1/platform/support/inbox", { code: authenticatorCode(enrollment.totpURI) }));
    const metadata = support.records.find((entry: { id: string }) => entry.id === supportId);
    assert.equal(metadata.priority, "HIGH");
    assert.equal("description" in metadata, false);
    assert.equal(metadata.status, "OPEN");
    const progress = { code: authenticatorCode(enrollment.totpURI), organizationId: organization.id, ticketId: supportId,
      expected: "OPEN", next: "IN_PROGRESS" };
    assert.equal((await json(await send("/api/v1/platform/support/triage", progress))).status, "IN_PROGRESS");
    assert.equal((await send("/api/v1/platform/support/triage", progress)).status, 409);
    assert.equal((await json(await send(`${ops}/support`))).requests.find((entry: { id: string }) => entry.id === supportId).status, "IN_PROGRESS");
    assert.equal((await send("/api/v1/platform/support/inbox", { code: "not-a-code" })).status, 400);

    await json(await send("/api/auth/sign-out", {}));
    cookie = "";
    const login = await send("/api/auth/sign-in/email", { email: user.email, password: "contraseña-pruebas-local" });
    assert.equal((await json(login)).twoFactorRedirect, true);
    cookie = login.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
    assert.equal((await send("/api/v1/platform/support/access")).status, 401);
    const confirm = await send("/api/auth/two-factor/verify-totp", { code: authenticatorCode(enrollment.totpURI) });
    await json(confirm);
    cookie = confirm.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
    assert.equal((await json(await send("/api/v1/platform/support/access"))).enrolled, true);
    assert.equal(await db.retailSale.count(), 0);
  } finally {
    server.close();
    await once(server, "close");
    await db.$disconnect();
    await authPool.end();
  }
});
