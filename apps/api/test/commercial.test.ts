import assert from "node:assert/strict";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import { db } from "@operia/database";
import { app } from "../src/app";
import { makeFiscalSnapshot } from "../src/operations/fiscal-document";
import { openCredentials, sealCredentials } from "../src/operations/provider-secrets";
import { serviceWindow } from "../src/operations/whatsapp";

const issuer = { taxId: "1234567", legalName: "Emisor ficticio", establishment: "1", tradeName: "Sucursal ficticia",
  address: "Calle de pruebas 12", postalCode: "01001", municipality: "Guatemala", department: "Guatemala" };
const recipient = { recipient: "Cliente ficticio", recipientId: "1234568", recipientAddress: "Calle de pruebas 34",
  postalCode: "01001", municipality: "Guatemala", department: "Guatemala", confirmedGeneralVat: true };

test("FEL usa centavos exactos y reparte el descuento sin modificar el total de POS", () => {
  const snapshot = makeFiscalSnapshot(issuer, recipient, { totalCents: 223, discountCents: 1,
    items: Array.from({ length: 2 }, () => ({ productName: "Artículo de prueba", unitName: "Unidad", quantity: 1, unitPriceCents: 112 })) },
  "fc379566-f191-42b9-b983-f35a67e1b8d2", new Date("2026-12-12T03:00:00Z"));
  assert.equal(snapshot.Header.IssuedDateTime, "2026-12-11T21:00:00-06:00");
  assert.equal(snapshot.Totals.GrandTotal.InvoiceTotal, "2.230000");
  assert.equal(snapshot.Totals.TotalTaxes.TotalTax[0]?.Amount, "0.238929");
  assert.equal(snapshot.Items[0]?.Discounts?.Discount[0]?.Amount, "0.010000");
  const now = Date.now();
  assert.equal(serviceWindow(new Date(now - 86_400_000), now), false);
  assert.equal(serviceWindow(new Date(now - 86_399_999), now), true);
  assert.equal(serviceWindow(new Date(now + 1), now), false);
});

test("cotización a POS, Digifact simulado y atención WhatsApp aislados por empresa", async (context) => {
  const appSecret = "app-secret-ficticio-para-prueba";
  const metaToken = "token-ficticio-de-acceso-whatsapp";
  const verification = "token-ficticio-de-validacion-webhook";
  process.env.OPERIA_PROVIDER_MASTER_KEY = randomBytes(32).toString("base64");
  process.env.OPERIA_META_APP_SECRET = appSecret;
  process.env.OPERIA_META_VERIFY_TOKEN = verification;
  process.env.OPERIA_META_GRAPH_VERSION = "v99.0";
  const sealed = sealCredentials("empresa:a", metaToken);
  assert.equal(openCredentials("empresa:a", sealed), metaToken);
  assert.throws(() => openCredentials("empresa:b", sealed));

  const server = app.listen(0, "127.0.0.1");
  context.after(() => server.close());
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}`;
  const origin = new URL(process.env.BETTER_AUTH_URL!).origin;
  const suffix = randomUUID().slice(0, 8);
  let cookie = "";
  const send = (path: string, payload?: object) => fetch(base + path, {
    method: payload ? "POST" : "GET", headers: { origin, cookie, ...(payload && { "Content-Type": "application/json" }) },
    body: payload && JSON.stringify(payload),
  });
  const read = async (response: Response, expected = 200) => {
    assert.equal(response.status, expected, await response.clone().text());
    return response.json();
  };
  async function rollCompany(label: string) {
    const registration = await send("/api/auth/sign-up/email", { name: "Operador ficticio", email: `${label}-${suffix}@example.test`, password: "clave-de-prueba-local" });
    await read(registration);
    cookie = registration.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
    const org = await read(await send("/api/v1/organizations", { name: "Empresa ficticia", slug: `${label}-${suffix}` }), 201);
    return `/api/v1/organizations/${org.slug}`;
  }

  const waba = "41000001234";
  const number = String(52000000000 + Number.parseInt(suffix, 16));
  const outgoing = "wamid.fixtureoutbound";
  const authNumber = randomUUID();
  const whatsapp = "/api/v1/integrations/meta/whatsapp/webhook";
  let certified = 0;
  let sent = 0;
  const actualFetch = globalThis.fetch;
  const metaEvent = (entry: object, id = waba, valid = true) => {
    const body = JSON.stringify({ object: "whatsapp_business_account", entry: [{ id, changes: [{ field: "messages",
      value: { messaging_product: "whatsapp", metadata: { phone_number_id: number }, ...entry } }] }] });
    return actualFetch(base + whatsapp, { method: "POST", body, headers: { "Content-Type": "application/json",
      "X-Hub-Signature-256": "sha256=" + createHmac("sha256", valid ? appSecret : "firma-falsa").update(body).digest("hex") } });
  };
  const timestamp = () => String(Math.floor(Date.now() / 1000));
  context.mock.method(globalThis, "fetch", async (url: string, options?: RequestInit) => {
    if (url === "https://testnucgt.digifact.com/api/login/get_token") return Response.json({ token: "fixture-Digifact-token" });
    if (url.startsWith("https://testnucgt.digifact.com/api/v2/transform/nuc_json?")) {
      certified++;
      if (certified === 2) throw new Error("Timeout simulado");
      const payload = JSON.parse(String(options?.body));
      assert.equal(payload.Seller.TaxID, issuer.taxId);
      assert.equal(payload.Totals.GrandTotal.InvoiceTotal, "10.990000");
      return Response.json({ code: "1", authNumber, batch: "A001", serial: "777",
        responseData1: Buffer.from("<fixture />").toString("base64"), responseData3: Buffer.from("%PDF-1.4\n%%EOF\n").toString("base64") });
    }
    if (url.startsWith(`https://graph.facebook.com/v99.0/${waba}/phone_numbers?`)) {
      assert.equal(new Headers(options?.headers).get("Authorization"), "Bearer " + metaToken);
      return Response.json({ data: [{ id: number, display_phone_number: "+502 2000 0000" }] });
    }
    if (url === `https://graph.facebook.com/v99.0/${number}/messages`) {
      sent++;
      assert.equal(JSON.parse(String(options?.body)).to, "50222330000");
      assert.equal((await metaEvent({ statuses: [{ id: outgoing, status: "delivered", timestamp: timestamp() }] })).status, 200);
      return Response.json({ messages: [{ id: outgoing }] });
    }
    assert.ok(url.startsWith(base), "Las llamadas a proveedores deben ser simuladas.");
    return actualFetch(url, options);
  });
  const org = await rollCompany("comercial");
  const ownerCookie = cookie;
  const ops = org + "/operations";
  const branchId = (await read(await send(org + "/lots"))).branches[0].id;
  const contactId = randomUUID();
  await read(await send(ops + "/crm/customers", { id: contactId, name: "Contacto ficticio", email: "", phone: "22330000" }));
  const product = (await read(await send(ops + "/catalog/import", { id: randomUUID(), branchId, rows: [{ sku: "PRUEBA-001",
    name: "Artículo ficticio", priceCents: 1120, trackLots: false, opening: { quantity: 8, costCents: 200 } }] }))).created;
  assert.equal(product, 1);
  const productId = (await read(await send(ops + "/catalog"))).products[0].id;
  const task = { id: randomUUID(), title: "Seguimiento ficticio", kind: "TASK" };
  await read(await send(ops + `/crm/contacts/${contactId}/activities`, task), 201);
  await read(await send(ops + `/crm/contacts/${contactId}/activities`, task), 201);
  assert.ok((await read(await send(ops + `/crm/activities/${task.id}/complete`, {}))).completedAt);
  const opportunityId = randomUUID();
  await read(await send(ops + "/crm/opportunities", { id: opportunityId, customerId: contactId, title: "Proyecto ficticio" }));
  const quote = { opportunityId, id: randomUUID(), validThrough: new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10),
    customerId: contactId, branchId, discountCents: 21, discountReason: "Ajuste ficticio", lines: [{ productId, quantity: 1 }] };
  const quoteRoot = ops + "/crm/quotes";
  const initial = await read(await send(quoteRoot, quote), 201);
  assert.equal(initial.snapshot.lines[0].availableUnits, 8);
  assert.equal(initial.snapshot.opportunityTitle, "Proyecto ficticio");
  assert.equal((await send(quoteRoot + `/${quote.id}/action`, { action: "ISSUE", version: 1 })).status, 409);
  const issue = (await read(await send(quoteRoot + `/${quote.id}/action`, { action: "ISSUE", version: 1, approveDiscount: true }))).quote;
  const share = await read(await send(quoteRoot + `/${quote.id}/action`, { action: "SHARE", version: issue.version }));
  const shared = "/api/v1/public/quotes/" + share.token;
  const publicView = await read(await send(shared));
  assert.equal(publicView.totalCents, 1099);
  assert.equal(new Date(publicView.validUntil).toISOString(), initial.validUntil);
  assert.equal(publicView.lines[0].productId, undefined);
  assert.equal(publicView.lines[0].availableUnits, undefined);
  assert.equal(publicView.customer, undefined);
  const accepted = (await read(await send(quoteRoot + `/${quote.id}/action`, { action: "ACCEPT", version: share.quote.version, evidence: "Aceptación ficticia por teléfono" }))).quote;
  assert.equal(accepted.state, "ACCEPTED");
  const shiftId = randomUUID();
  await read(await send(ops + "/cash/open", { branchId, id: shiftId, openingCents: 0 }));
  const sale = { id: randomUUID(), quoteId: quote.id, branchId, shiftId, customerId: contactId, discountCents: 21, discountReason: "Ajuste ficticio",
    items: [{ productId, quantity: 1, expectedCents: 1120 }], payments: [{ method: "CASH", amountCents: 1099 }] };
  assert.equal((await send(ops + "/sales", { ...sale, discountReason: "Otro motivo" })).status, 409);
  await read(await send(ops + "/sales", sale));
  await read(await send(ops + "/sales", sale));
  assert.equal((await send(ops + "/sales", { ...sale, id: randomUUID() })).status, 409);
  assert.equal((await send(shared)).status, 404);
  assert.equal((await read(await send(ops + `/crm/contacts/${contactId}/profile`))).sales.length, 1);

  const fel = ops + "/integrations/fel";
  const setup = await read(await send(fel + "/setup", { ...issuer, branchId, username: "usuariofixture", password: "claveficticia" }));
  assert.equal(setup.credentials, undefined);
  assert.equal((await send(fel + "/documents", { ...recipient, saleId: sale.id })).status, 409);
  await read(await send(fel + `/setup/${branchId}/verify`, {}));
  await read(await send(fel + "/documents", { ...recipient, saleId: sale.id }), 201);
  await read(await send(fel + "/documents", { ...recipient, saleId: sale.id }), 201);
  assert.equal((await send(fel + "/documents", { ...recipient, saleId: sale.id, recipient: "Otro receptor" })).status, 409);
  const certify = fel + `/documents/${sale.id}/certify`;
  const certs = await Promise.all([send(certify, {}), send(certify, {})]);
  assert.ok((await Promise.all(certs.map((res) => read(res)))).some((res) => res.state === "TEST_CERTIFIED"));
  assert.equal(certified, 1);
  assert.equal((await send(fel + `/documents/${sale.id}/artifacts/pdf`)).headers.get("content-type"), "application/pdf");
  const secondSale = randomUUID();
  await read(await send(ops + "/sales", { ...sale, quoteId: undefined, id: secondSale }));
  await read(await send(fel + "/documents", { ...recipient, saleId: secondSale }), 201);
  const secondCert = fel + `/documents/${secondSale}/certify`;
  assert.equal((await read(await send(secondCert, {}))).state, "UNKNOWN_RESULT");
  assert.equal((await read(await send(secondCert, {}))).state, "UNKNOWN_RESULT");
  assert.equal(certified, 2);

  const channel = ops + "/communications/whatsapp";
  const checked = await read(await send(channel + "/channels", { wabaId: waba, phoneNumberId: number, token: metaToken }), 201);
  assert.equal(checked.credentials, undefined);
  const challenge = await send(whatsapp + `?hub.mode=subscribe&hub.challenge=12345&hub.verify_token=${verification}`);
  assert.equal(await challenge.text(), "12345");
  const incoming = { messages: [{ id: "wamid.fixtureinbound", from: "50222330000", timestamp: timestamp(), type: "text", text: { body: "Consulta ficticia" } }] };
  assert.equal((await metaEvent(incoming, waba, false)).status, 401);
  assert.equal((await metaEvent(incoming, "41000000000")).status, 200);
  assert.equal((await read(await send(channel))).conversations.length, 0);
  assert.equal((await metaEvent(incoming)).status, 200);
  assert.equal((await metaEvent(incoming)).status, 200);
  const inbox = await read(await send(channel));
  const conversation = inbox.conversations[0];
  assert.equal(conversation.customer.id, contactId);
  const thread = channel + "/conversations/" + conversation.id;
  assert.equal((await read(await send(thread))).messages.length, 1);
  const message = { id: randomUUID(), text: "Respuesta ficticia", kind: "TEXT" };
  assert.equal((await send(thread + "/messages", message)).status, 409);
  await read(await send(thread, { action: "CONSENT", consent: "GRANTED", evidence: "Autorización ficticia" }));
  await read(await send(thread, { action: "ASSIGN", userId: inbox.actorId }));
  const note = await read(await send(thread + "/messages", { id: randomUUID(), text: "Nota privada ficticia", kind: "NOTE" }), 200);
  assert.equal(note.state, "INTERNAL");
  assert.equal((await read(await send(thread + "/messages", message), 201)).state, "DELIVERED");
  await read(await send(thread + "/messages", message));
  assert.equal(sent, 1);
  await metaEvent({ statuses: [{ id: outgoing, status: "read", timestamp: timestamp() }, { id: outgoing, status: "sent", timestamp: timestamp() }] });
  assert.equal((await read(await send(thread))).messages.find((item: { id: string }) => item.id === message.id).state, "READ");
  await metaEvent({ messages: [{ ...incoming.messages[0], id: "wamid.optoutfixture", timestamp: String(Number(timestamp()) + 2), text: { body: "BAJA" } }] });
  assert.equal((await read(await send(thread))).conversation.consent, "REVOKED");
  assert.equal((await send(thread + "/messages", { ...message, id: randomUUID() })).status, 409);

  const other = await rollCompany("otra-empresa");
  assert.equal((await send(thread)).status, 404);
  assert.equal((await send(other + "/operations/communications/whatsapp/conversations/" + conversation.id)).status, 404);
  assert.equal((await send(other + "/operations/integrations/fel/documents/" + sale.id + "/artifacts/pdf")).status, 404);
  assert.equal(await db.crmQuote.count(), 0);
  assert.equal(await db.conversationMessage.count(), 0);
  cookie = ownerCookie;
  assert.equal((await read(await send(quoteRoot))).quotes[0].state, "CONVERTED");
});
