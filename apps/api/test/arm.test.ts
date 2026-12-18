import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import { asUser, db, selectWorkspace } from "@operia/database";
import { app } from "../src/app";
import { processNextArmRun } from "../src/operations/arm-runtime";

test("ARM controla versiones, permisos, aprobación única y transferencia", async (context) => {
  const server = app.listen(0, "127.0.0.1");
  context.after(() => server.close());
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}`;
  const webOrigin = new URL(process.env.BETTER_AUTH_URL!).origin;
  const suffix = randomUUID().slice(0, 8);
  const slug = `arm-pruebas-${suffix}`;
  const email = `arm-${suffix}@example.test`;
  const password = "clave-local-de-pruebas";
  let cookie = "";
  const send = (path: string, body?: object, origin = webOrigin) => fetch(base + path, {
    method: body ? "POST" : "GET", headers: { ...(cookie ? { cookie } : {}), ...(body ? { origin, "Content-Type": "application/json" } : {}) },
    body: body && JSON.stringify(body),
  });
  const read = async (request: Promise<Response>, expected = 200) => {
    const response = await request;
    assert.equal(response.status, expected, await response.clone().text());
    return response.json();
  };

  const created = await send("/api/auth/sign-up/email", { name: "Operadora ficticia", email, password });
  const session = await read(Promise.resolve(created));
  cookie = created.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
  const org = await read(send("/api/v1/organizations", { name: "Comercio ARM de prueba", slug }), 201);

  // The native credential flow shares the same Better Auth identity and tenant authorization.
  const mobile = await send("/api/auth/sign-in/email", { email, password }, "operia://");
  await read(Promise.resolve(mobile));
  cookie = mobile.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
  assert.equal((await read(send("/api/v1/organizations"))).organizations[0].id, org.id);
  assert.equal((await send("/api/v1/organizations", { name: "Solicitud bloqueada", slug: `nueva-${suffix}` }, "https://untrusted.example.test")).status, 403);

  const url = `/api/v1/organizations/${slug}`;
  const ops = url + "/operations";
  const arm = ops + "/arm";
  const branchId = (await read(send(url + "/lots"))).branches[0].id;
  await read(send(ops + "/catalog/import", { id: randomUUID(), branchId, rows: [{ sku: "LAB-042", name: "Libreta ficticia",
    trackLots: false, priceCents: 1234, opening: { quantity: 8, costCents: 710 } }] }));
  const version = await read(send(arm + "/versions", { name: "Asistente ficticio", branchIds: [branchId], dailyLimit: 15, quoteLimitCents: 5000 }), 201);
  assert.equal(version.number, 1);
  const published = await read(send(arm + "/state", { action: "PUBLISH", revision: 1, version: 1 }));
  assert.equal(published.state, "ACTIVE");
  assert.equal((await send(arm + "/state", { action: "PAUSE", revision: 1 })).status, 409);

  const initial = { id: randomUUID(), version: 1, mode: "PLAYGROUND", intent: "QUOTE", branchId, query: "LAB-042", quantity: 2 };
  assert.equal((await send(arm + "/runs", { ...initial, id: randomUUID(), branchId: randomUUID() })).status, 403);
  await read(send(arm + "/runs", initial), 202);
  await read(send(arm + "/runs", initial), 202);
  assert.equal((await send(arm + "/runs", { ...initial, quantity: 3 })).status, 409);
  assert.equal((await send(arm + "/runs", { ...initial, id: randomUUID(), provider: "OPENAI" })).status, 403);
  assert.equal(await processNextArmRun(), true);
  async function view(id: string) {
    return (await read(send(arm))).runs.find((run: { id: string }) => run.id === id);
  }
  const preview = await view(initial.id);
  assert.equal(preview.state, "COMPLETED");
  assert.equal(preview.result.totalCents, 2468);
  assert.equal(preview.result.products[0].available, 8);
  assert.equal("unitCostCents" in preview.result.products[0], false);
  assert.equal((await read(send(ops + "/crm/quotes"))).quotes.length, 0);
  assert.equal((await send(arm + `/runs/${initial.id}/decision`, { action: "APPROVE" })).status, 404);

  const conversationId = randomUUID();
  const customerId = randomUUID();
  const channel = randomUUID();
  await asUser(session.user.id, async (tx) => {
    await selectWorkspace(tx, org.id);
    await tx.customer.create({ data: { id: customerId, organizationId: org.id, name: "Persona de prueba", createdBy: session.user.id } });
    await tx.messageChannel.create({ data: { id: channel, organizationId: org.id, displayPhone: "+502 2000 0000",
      wabaId: "99123456780", phoneNumberId: String(10000000000 + Number.parseInt(suffix, 16)), credentials: "fixture-runtime",
      state: "ACTIVE", createdBy: session.user.id, verifiedAt: new Date() } });
    await tx.messageConversation.create({ data: { id: conversationId, organizationId: org.id, channelId: channel, customerId, phone: "+50220000001" } });
  });
  const run = { id: randomUUID(), branchId, mode: "CONVERSATION", conversationId, intent: "QUOTE", query: "LAB-042", quantity: 3 };
  await read(send(arm + "/runs", run), 202);
  assert.equal(await processNextArmRun(), true);
  assert.equal((await view(run.id)).result.totalCents, 3702);
  const action = arm + `/runs/${run.id}/decision`;
  const approvals = await Promise.all([read(send(action, { action: "APPROVE" })), read(send(action, { action: "APPROVE" }))]);
  assert.equal(approvals[0].quoteId, approvals[1].quoteId);
  assert.equal((await read(send(ops + "/crm/quotes"))).quotes.length, 1);
  assert.equal((await read(send(ops + "/catalog?branch=" + branchId))).products[0].available, 8);

  const sensitive = { ...run, id: randomUUID(), query: "Quiero una persona y ayuda con la dosis" };
  await read(send(arm + "/runs", sensitive), 202);
  assert.equal(await processNextArmRun(), true);
  assert.equal((await view(sensitive.id)).state, "HANDOFF");
  const next = { ...run, id: randomUUID() };
  await read(send(arm + "/runs", next), 202);
  await read(send(arm + `/runs/${sensitive.id}/decision`, { action: "TAKE_OVER" }));
  assert.equal((await view(next.id)).state, "SUPERSEDED");
  const pending = { ...run, id: randomUUID() };
  await read(send(arm + "/runs", pending), 202);
  await read(send(arm + "/state", { action: "PAUSE", revision: published.revision }));
  assert.equal(await processNextArmRun(), true);
  assert.equal((await view(pending.id)).state, "SUPERSEDED");
  assert.equal(await db.armRun.count(), 0);

  const originalFetch = globalThis.fetch;
  const savedKey = process.env.OPERIA_OPENAI_API_KEY;
  const savedModel = process.env.OPERIA_OPENAI_MODEL;
  process.env.OPERIA_OPENAI_API_KEY = "clave-para-pruebas-simuladas";
  process.env.OPERIA_OPENAI_MODEL = "modelo-ficticio";
  context.after(() => {
    if (savedKey === undefined) delete process.env.OPERIA_OPENAI_API_KEY; else process.env.OPERIA_OPENAI_API_KEY = savedKey;
    if (savedModel === undefined) delete process.env.OPERIA_OPENAI_MODEL; else process.env.OPERIA_OPENAI_MODEL = savedModel;
  });
  let validTool = true;
  context.mock.method(globalThis, "fetch", async (target: string, options?: RequestInit) => {
    if (target !== "https://api.openai.com/v1/responses") return originalFetch(target, options);
    const body = JSON.parse(String(options?.body));
    assert.equal(body.store, false);
    assert.equal(body.tools.length, 1);
    return Response.json({ output: [{ type: "function_call", name: validTool ? "plan_catalog_request" : "send_whatsapp",
      arguments: JSON.stringify({ action: "SEARCH", query: "LAB-042" }) }], usage: { input_tokens: 60, output_tokens: 20 } });
  });
  const draft = await read(send(arm + "/versions", { ...version.settings, allowPlanning: true }), 201);
  const modelRun = { ...initial, id: randomUUID(), version: draft.number, provider: "OPENAI", query: "Busco una libreta para notas" };
  await read(send(arm + "/runs", modelRun), 202);
  assert.equal(await processNextArmRun(), true);
  assert.equal((await view(modelRun.id)).result.totalCents, 2468);
  assert.equal((await view(modelRun.id)).inputTokens, 60);
  validTool = false;
  const invalid = { ...modelRun, id: randomUUID() };
  await read(send(arm + "/runs", invalid), 202);
  assert.equal(await processNextArmRun(), true);
  assert.equal((await view(invalid.id)).state, "HANDOFF");
  assert.equal((await read(send(ops + "/crm/quotes"))).quotes.length, 1);
});
