import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { asUser, authPool, db, selectWorkspace } from "@operia/database";
import { test } from "node:test";
import { app } from "../src/app";
import { dateWindow } from "../src/inventory";
import { tickAnalyticsSchedules } from "../src/operations/analytics-schedules";

test("aprovisiona una empresa, persiste onboarding y distingue solicitud, plan y consola", async (testContext) => {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}`;
  const origin = new URL(process.env.BETTER_AUTH_URL!).origin;
  const suffix = randomUUID().slice(0, 8);
  let cookie = "";
  const send = (path: string, body?: object, requestOrigin = origin) => fetch(base + "/api/v1" + path, {
    method: body ? "POST" : "GET", headers: { origin: requestOrigin, cookie, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body && JSON.stringify(body),
  });
  async function json(response: Response, status = 200) {
    assert.equal(response.status, status, response.ok ? undefined : await response.clone().text());
    return response.json();
  }

  try {
    const plans = await json(await send("/plans"));
    assert.deepEqual(plans.plans.map((plan: { amountCents: number }) => plan.amountCents), [30000, 45000, 60000]);
    const lead = { name: "Contacto ficticio", email: `lead-${suffix}@example.test`, industry: "ELECTRONICS", consent: true };
    assert.equal((await send("/demo-requests", { ...lead, consent: false })).status, 400);
    assert.equal((await send("/demo-requests", lead, "https://other.example.test")).status, 403);
    for (let i = 0; i < 5; i += 1) assert.equal((await send("/demo-requests", lead)).status, 202);
    assert.equal((await send("/demo-requests", lead)).status, 429);

    const registration = await fetch(base + "/api/auth/sign-up/email", { method: "POST", headers: { origin, "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Titular SaaS de prueba", email: `saas-test-${suffix}@example.test`, password: "contraseña-pruebas-local" }) });
    const { user } = await json(registration);
    cookie = registration.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
    const companyInput = { name: "Empresa SaaS de prueba", slug: `saas-prueba-${suffix}` };
    const company = await json(await send("/organizations", companyInput), 201);
    assert.equal((await json(await send("/organizations", companyInput))).id, company.id);
    const ops = `/organizations/${company.slug}/operations`;
    const onboarding = `${ops}/saas/onboarding`;
    const before = await json(await send(onboarding));
    assert.equal(before.step, 1);
    assert.equal(before.checklist.branches, 1);
    assert.equal((await send(onboarding, { action: "FINISH", version: before.version })).status, 409);
    const profile = await json(await send(onboarding, { action: "PROFILE", version: before.version,
      legalName: "Comercial ficticia", taxId: "CF", industry: "ELECTRONICS" }));
    assert.equal(profile.step, 2);
    assert.equal((await json(await send(onboarding))).profile.industry, "ELECTRONICS");
    const preferences = await json(await send(onboarding, { action: "PREFERENCES", version: profile.version, displayName: "Sello de prueba",
      logoData: null, capabilities: { FUEL_MANAGEMENT: true, CREDIT_MANAGEMENT: true, ANALYTICS: true, PURCHASES: true } }));
    assert.equal(preferences.capabilities.FUEL_MANAGEMENT, true);
    const selected = await json(await send(onboarding, { action: "PLAN", version: preferences.version, requestedPlan: "INTELLIGENCE" }));
    const finished = await json(await send(onboarding, { action: "FINISH", version: selected.version }));
    assert.ok(finished.completedAt);

    const subscription = `${ops}/saas/subscription`;
    const portal = await json(await send(subscription));
    assert.equal(portal.requestedPlan, "INTELLIGENCE");
    assert.equal(portal.subscription, null);
    assert.equal(portal.history.length, 0);
    assert.equal(portal.usage.members, 1);
    const input = { id: randomUUID(), kind: "WHATSAPP", reason: "Consulta ficticia de activación." };
    const first = await json(await send(`${ops}/saas/requests`, input), 201);
    assert.equal((await json(await send(`${ops}/saas/requests`, input), 201)).id, first.id);
    assert.equal((await send(`${ops}/saas/requests`, { ...input, id: randomUUID() })).status, 409);
    assert.equal((await json(await send(subscription))).requests[0].state, "OPEN");
    assert.equal((await send("/platform/console/access")).status, 403);
    assert.equal((await send("/platform/console/overview", { code: "000000" })).status, 403);
    await asUser(user.id, async (tx) => {
      await selectWorkspace(tx, company.id);
      const [row] = await tx.$queryRaw<{ role: string | null }[]>`SELECT operia_console_role() AS role`;
      assert.equal(row.role, null);
      const [blocked] = await tx.$queryRaw<{ saved: boolean }[]>`
        SELECT operia_console_tenant(${company.id}::uuid,true,'No tiene permiso',${randomUUID()}::uuid) AS saved
      `;
      assert.equal(blocked.saved, false);
    });

    const intelligence = `${ops}/analytics/intelligence`;
    process.env.OPERIA_OPENAI_API_KEY = "sk-ficticia-prueba";
    process.env.OPERIA_OPENAI_MODEL = "modelo-ficticio";
    let providerCalls = 0;
    let providerUnavailable = false;
    const originalFetch = globalThis.fetch;
    testContext.mock.method(globalThis, "fetch", (resource: RequestInfo | URL, init?: RequestInit) => {
      if (String(resource) !== "https://api.openai.com/v1/responses") return originalFetch(resource, init);
      providerCalls += 1;
      if (providerUnavailable) return Promise.resolve(new Response(null, { status: 503 }));
      const payload = JSON.parse(String(init?.body));
      const source = JSON.parse(payload.input);
      assert.equal(payload.store, false);
      assert.equal(source.tool, "sales");
      assert.equal(source.facts.netCents, 0);
      assert.equal(payload.tools, undefined);
      assert.ok(!payload.input.includes(company.slug));
      return Promise.resolve(Response.json({ output: [{ type: "message", content: [{ type: "output_text", text: "El período ficticio no tiene ventas." }] }],
        usage: { input_tokens: 120, output_tokens: 20 } }));
    });
    const day = dateWindow().today;
    const ask = { id: randomUUID(), tool: "sales", query: { from: day, to: day, branches: [], comparison: "none" },
      question: "¿Cuál fue la venta neta del período?" };
    assert.equal((await send(intelligence, ask)).status, 403);
    assert.equal((await send(intelligence, { ...ask, tool: "sql" })).status, 400);
    await json(await send(intelligence + "/settings", { enabled: true }));
    await asUser(user.id, async (tx) => {
      await selectWorkspace(tx, company.id);
      await tx.analyticsAiConfig.update({ where: { organizationId: company.id }, data: { monthlyRequests: 1 } });
    });
    const tries = await Promise.all([send(intelligence, ask), send(intelligence, { ...ask, id: randomUUID() })]);
    assert.deepEqual(tries.map((item) => item.status).sort(), [200, 429]);
    const answer = await json(tries.find((item) => item.ok)!);
    assert.equal(answer.source.facts.netCents, 0);
    assert.equal(providerCalls, 1);
    const metered = await json(await send(intelligence));
    assert.equal(metered.used, 1);
    assert.equal(metered.inputTokens + metered.outputTokens, 140);
    await asUser(user.id, async (tx) => {
      await selectWorkspace(tx, company.id);
      await tx.analyticsAiConfig.update({ where: { organizationId: company.id }, data: { monthlyRequests: 2 } });
    });
    providerUnavailable = true;
    assert.equal((await send(intelligence, { ...ask, id: randomUUID() })).status, 502);
    assert.equal((await json(await send(`${ops}/analytics/query`, ask.query))).sales.netCents, 0);

    await authPool.query('UPDATE "user" SET "emailVerified" = true WHERE id = $1', [user.id]);
    const id = randomUUID();
    const schedule = { id, name: "Reporte de prueba", starts: "2090-11-05", frequency: "ONCE", channel: "all" };
    await json(await send(`${ops}/analytics/schedules`, schedule), 201);
    await json(await send(`${ops}/analytics/schedules`, schedule), 201);
    await asUser(user.id, async (tx) => {
      await selectWorkspace(tx, company.id);
      await tx.analyticsSchedule.update({ where: { organizationId_id: { organizationId: company.id, id } },
        data: { nextAt: new Date(Date.now() - 120000) } });
    });
    await Promise.all([tickAnalyticsSchedules(), tickAnalyticsSchedules()]);
    const listed = await json(await send(`${ops}/analytics/schedules`));
    const executions = listed.executions.filter((item: { schedule: { name: string } }) => item.schedule.name === schedule.name);
    assert.equal(executions.length, 1);
    assert.equal(executions[0].status, "SUCCEEDED");
    assert.equal(executions[0].attempts, 1);
    const report = await json(await send(`${ops}/analytics/executions/${executions[0].id}`));
    assert.ok(report.to <= dateWindow().today);
    assert.equal(report.sales.netCents, 0);
    await json(await send(`${ops}/analytics/schedules/${id}/cancel`, {}));
    assert.equal((await json(await send(`${ops}/analytics/schedules`))).schedules[0].cancelled, true);
  } finally {
    server.close();
    await once(server, "close");
    await db.$disconnect();
    await authPool.end();
  }
});
