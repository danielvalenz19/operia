import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";

const origin = new URL(process.env.BETTER_AUTH_URL ?? "");
const mail = new URL(process.env.OPERIA_QA_MAIL_URL ?? "");
assert.equal(origin.protocol, "https:");
assert.equal(origin.hostname, "127.0.0.1");
assert.equal(mail.hostname, "127.0.0.1");
const ownerEmail = "propietario@example.test";
const cashierEmail = "caja@example.test";
const secondOwnerEmail = "otra-empresa@example.test";
const password = "clave-ficticia-de-piloto";
const isoTime = () => new Date().toISOString();

function session() {
  const cookies = new Map();
  return {
    async request(path, { body, from = origin.origin, method = body === undefined ? "GET" : "POST" } = {}) {
      const address = new URL(path, origin);
      assert.equal(address.origin, origin.origin);
      const response = await fetch(address, {
        method, redirect: "manual", signal: AbortSignal.timeout(10_000),
        headers: {
          ...(method === "POST" ? { Origin: from, "Content-Type": "application/json" } : {}),
          Cookie: [...cookies].map(([key, value]) => key + "=" + value).join("; "),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const issued = response.headers.getSetCookie();
      for (const value of issued) {
        const first = value.split(";")[0];
        const split = first.indexOf("=");
        const key = first.slice(0, split);
        const content = first.slice(split + 1);
        if (content) cookies.set(key, content);
        else cookies.delete(key);
      }
      return { response, issued };
    },
    async json(path, body, status = 200) {
      const { response } = await this.request(path, { body });
      assert.equal(response.status, status, `${path} ${await response.clone().text()}`);
      return response.json();
    },
  };
}

async function readMail(email, subject) {
  for (let n = 0; n < 35; n++) {
    const filters = new URLSearchParams({ query: `to:${email}` });
    const found = await (await fetch(new URL("/api/v1/search?" + filters, mail))).json();
    const message = found.messages?.find((row) => row.Subject === subject || row.Subject.startsWith(subject + " "));
    if (message) return (await (await fetch(new URL("/api/v1/message/" + encodeURIComponent(message.ID), mail))).json()).Text;
    await new Promise((resolve) => setTimeout(resolve, 350));
  }
  throw new Error(`Mailpit no recibió el mensaje de prueba «${subject}».`);
}

function readLocalLink(text) {
  const candidate = text.match(/https:\/\/[^\s]+/)?.[0];
  const parsed = new URL(candidate ?? "");
  assert.equal(parsed.origin, origin.origin);
  return parsed;
}

async function enroll(client, email) {
  const credentials = { email, password };
  await client.json("/api/auth/sign-up/email", { name: "Operador ficticio", ...credentials });
  await client.json("/api/auth/sign-in/email", credentials, 403);
  const verification = readLocalLink(await readMail(email, "Verificá tu correo en Operia"));
  assert.equal(verification.pathname, "/api/auth/verify-email");
  const verified = await client.request(verification.href);
  assert.ok([200, 302, 303].includes(verified.response.status), await verified.response.text());
  let signed = await client.request("/api/auth/sign-in/email", { body: credentials });
  if (signed.response.status === 429) {
    const delay = Number(signed.response.headers.get("x-retry-after"));
    assert.ok(delay > 0 && delay <= 15, "Tiempo de espera inesperado para iniciar sesión desde la IP compartida.");
    await new Promise((resolve) => setTimeout(resolve, (delay + 1) * 1000));
    signed = await client.request("/api/auth/sign-in/email", { body: credentials });
  }
  assert.equal(signed.response.status, 200, await signed.response.clone().text());
  assert.ok(signed.issued.some((cookie) => /session_token=/.test(cookie) && /; Secure/i.test(cookie) &&
    /; HttpOnly/i.test(cookie) && /; SameSite=/i.test(cookie)), "La sesión debe viajar en una cookie protegida.");
}

const owner = session();
const cashier = session();
const outsider = session();
const live = await owner.request("/api/v1/health/live");
assert.equal(live.response.status, 200);
assert.match(live.response.headers.get("strict-transport-security") ?? "", /max-age=\d+/);
await owner.json("/api/v1/organizations", undefined, 401);
await owner.json("/api/auth/sign-up/email", { name: "Cuenta ficticia excluida", email: "excluido@example.test", password }, 403);
await enroll(owner, ownerEmail);

const slug = "comercio-piloto-ficticio";
const org = "/api/v1/organizations/" + slug;
const ops = org + "/operations";
const unauthorized = await owner.request("/api/v1/organizations", { body: { name: "Origen excluido", slug }, from: "https://otro.example.test" });
assert.equal(unauthorized.response.status, 403);
await owner.json("/api/v1/organizations", { name: "Comercio piloto de prueba", slug }, 201);
const access = await owner.json(org + "/access");
assert.equal(access.webPilot, true);
assert.equal(access.plan, "COMMERCIAL");
for (const key of ["FEL", "WHATSAPP", "ARM", "AI_INTELLIGENCE"]) {
  assert.equal(access.capabilities.find((capability) => capability.key === key)?.enabled, false);
}
for (const path of ["/integrations", "/integrations/fel/documents", "/communications/whatsapp", "/arm", "/analytics/intelligence"]) {
  await owner.json(ops + path, undefined, 403);
}
await owner.json(ops + "/integrations/billing/live/start", {}, 403);
await owner.json("/api/v1/integrations/meta/whatsapp/webhook", undefined, 403);
await owner.json("/api/v1/integrations/recurrente/live", {}, 403);
await owner.json("/api/v1/integrations/recurrente/webhook", {}, 403);
await owner.json("/api/v1/public/quotes/prueba", undefined, 403);
await owner.json("/api/v1/demo-requests", {}, 403);

await owner.json(ops + "/invitations", { email: "excluido@example.test", role: "CASHIER" }, 403);
await owner.json(ops + "/invitations", { email: cashierEmail, role: "CASHIER" }, 201);
await enroll(cashier, cashierEmail);
const invite = readLocalLink(await readMail(cashierEmail, "Invitación al equipo de Operia")).searchParams.get("invite");
assert.ok(invite);
await cashier.json("/api/v1/invitations/accept", { token: invite });
await cashier.json(ops + "/settings", undefined, 403);
await enroll(outsider, secondOwnerEmail);
await outsider.json("/api/v1/organizations", { name: "Otra empresa de prueba", slug: "otra-empresa-ficticia" }, 201);
await outsider.json(org + "/lots", undefined, 404);

const { branches: [branch] } = await owner.json(org + "/lots");
const branchId = branch.id;
const team = await owner.json(ops + "/team/access");
const member = team.members.find((item) => item.role === "CASHIER");
assert.ok(member);
await owner.json(ops + "/team/access", { id: randomUUID(), userId: member.userId, branchIds: [branchId] });
assert.equal((await cashier.json(org + "/access")).branchRestricted, true);
await cashier.json(ops + "/activity", undefined, 403);
const rows = Array.from({ length: 64 }, (_, n) => ({
  sku: `PILOTO-${String(n).padStart(2, "0")}`, name: `Artículo ficticio ${n}`,
  priceCents: 1250, trackLots: false, opening: { quantity: 24, costCents: 700 },
}));
assert.equal((await owner.json(ops + "/catalog/import", { id: randomUUID(), branchId, rows })).created, rows.length);
const product = (await owner.json(ops + `/catalog?branch=${branchId}&q=PILOTO-00`)).products[0];
const customerId = randomUUID();
await owner.json(ops + "/credit/customers", { id: customerId, name: "Cliente ficticio", email: "", phone: "",
  creditEnabled: true, creditLimitCents: 10_000, creditTermsDays: 30 }, 201);
const shiftId = randomUUID();
await cashier.json(ops + "/cash/open", { id: shiftId, branchId, openingCents: 5000 });
const sale = { id: randomUUID(), branchId, shiftId, items: [{ productId: product.id, quantity: 1, expectedCents: 1250 }],
  payments: [{ method: "CASH", amountCents: 1250 }] };
const tickets = await Promise.all([cashier.json(ops + "/sales", sale), cashier.json(ops + "/sales", sale)]);
assert.ok(tickets.every((ticket) => ticket.id === sale.id && ticket.totalCents === 1250));
const creditSale = await cashier.json(ops + "/sales", { id: randomUUID(), branchId, shiftId, customerId, creditCents: 2500, payments: [],
  items: [{ productId: product.id, quantity: 2, expectedCents: 1250 }] });
assert.equal(creditSale.creditCents, 2500);
const payment = { id: randomUUID(), branchId, customerId, cashShiftId: shiftId, amountCents: 800, method: "CASH" };
for (let n = 0; n < 2; n++) assert.equal((await cashier.json(ops + "/credit/payments", payment, 201)).id, payment.id);
assert.equal((await owner.json(ops + `/credit/statement/${customerId}`)).balanceCents, 1700);
assert.equal((await owner.json(ops + `/catalog?branch=${branchId}&q=PILOTO-00`)).products[0].available, 21);
await cashier.json(ops + `/sales/${sale.id}/receipt-emails`, { id: randomUUID(), email: ownerEmail }, 202);
await readMail(ownerEmail, "Comprobante de venta");
const emails = await cashier.json(ops + `/sales/${sale.id}/receipt-emails`);
assert.equal(emails[0]?.recipient, ownerEmail);
assert.equal((await cashier.json(ops + `/cash?branch=${branchId}`)).current.expectedCents, 7050);
const closing = await cashier.json(ops + "/cash/close", { id: randomUUID(), shiftId, countedCents: 7050 });
assert.equal(closing.differenceCents, 0);
assert.equal((await owner.json(ops + `/reports?branch=${branchId}`)).netCents, 3750);

const routes = [org + "/lots", ops + `/sales?branch=${branchId}`, ops + `/credit?branch=${branchId}`, ops + `/reports?branch=${branchId}`];
const concurrency = 12;
const rounds = 4;
const timings = [];
for (let round = 0; round < rounds; round++) {
  await Promise.all(Array.from({ length: concurrency }, async (_, index) => {
    const start = performance.now();
    await owner.json(routes[index % routes.length]);
    timings.push(performance.now() - start);
  }));
}
timings.sort((a, b) => a - b);
console.log(JSON.stringify({
  at: isoTime(), framework: "Compose aislado con Nginx, TLS de QA y Mailpit STARTTLS",
  verified: ["HTTPS", "lista de participantes", "cookie segura", "correo verificado", "invitación", "origen",
    "aislamiento", "proveedores detenidos", "catálogo", "caja", "venta", "crédito", "abono", "arqueo", "comprobante interno"],
  products: rows.length, reads: timings.length, concurrency, p95Ms: Math.round(timings[Math.ceil(timings.length * .95) - 1]),
}, null, 2));
