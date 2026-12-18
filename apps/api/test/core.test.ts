import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import { asUser, authPool, db, selectWorkspace } from "@operia/database";
import { app } from "../src/app";

test("capacidades multisectoriales y permisos empresariales y de sucursal bajo RLS", async () => {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}`;
  const origin = new URL(process.env.BETTER_AUTH_URL!).origin;
  const run = randomUUID().slice(0, 8);
  const organizations = "/api/v1/organizations";

  function request(path: string, cookie: string, body?: object) {
    return fetch(base + path, {
      method: body ? "POST" : "GET",
      headers: { origin, cookie, ...(body && { "content-type": "application/json" }) },
      body: body && JSON.stringify(body),
    });
  }

  async function json(response: Response, status = 200) {
    assert.equal(response.status, status, response.ok ? undefined : await response.clone().text());
    return response.json();
  }

  async function register(name: string) {
    const email = `core-${name}-${run}@example.test`;
    const response = await request("/api/auth/sign-up/email", "", { name, email, password: "contraseña-pruebas-local" });
    const { user } = await json(response);
    return { user, email, cookie: response.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ") };
  }

  try {
    const owner = await register("propietario");
    const cashier = await register("cajero");
    const company = await json(await request(organizations, owner.cookie, { slug: `core-${run}`, name: "Comercio de prueba" }), 201);
    const other = await json(await request(organizations, owner.cookie, { slug: `otra-${run}`, name: "Otra empresa" }), 201);
    const org = `${organizations}/${company.slug}`;
    const ops = `${org}/operations`;
    const first = (await json(await request(`${org}/lots`, owner.cookie))).branches[0].id;
    const second = (await json(await request(`${ops}/branches`, owner.cookie, { name: "Zona Norte" }), 201)).id;
    const unrelated = (await json(await request(`${organizations}/${other.slug}/lots`, owner.cookie))).branches[0].id;
    const product = await json(await request(`${ops}/catalog/products`, owner.cookie, {
      sku: "CORE", name: "Producto de prueba", priceCents: 1000,
    }), 201);

    assert.equal((await request(`${org}/fuel`, owner.cookie)).status, 403);
    await json(await request(`${ops}/settings`, owner.cookie, { sector: "FUEL", requestedPlan: "COMMERCIAL" }));
    await json(await request(`${org}/fuel`, owner.cookie));
    const mixed = await json(await request(`${org}/access`, owner.cookie));
    assert.equal(mixed.industry, "FUEL");
    for (const key of ["POS", "INVENTORY", "FUEL_MANAGEMENT"]) {
      assert.equal(mixed.capabilities.find((entry: { key: string }) => entry.key === key).enabled, true);
    }
    await json(await request(`${org}/fuel/settings`, owner.cookie, { creditEnabled: false }));
    const fuelToggle = { id: randomUUID(), capability: "FUEL_MANAGEMENT", enabled: false };
    await json(await request(`${ops}/capabilities`, owner.cookie, fuelToggle));
    await json(await request(`${ops}/capabilities`, owner.cookie, fuelToggle));
    assert.equal((await request(`${org}/fuel`, owner.cookie)).status, 403);
    assert.equal((await request(`${ops}/cash?branch=${first}&kind=FUEL`, owner.cookie)).status, 403);
    await json(await request(`${ops}/catalog`, owner.cookie));

    await authPool.query('UPDATE "user" SET "emailVerified" = true WHERE id = $1', [cashier.user.id]);
    const token = randomBytes(32).toString("base64url");
    const lotIds = await asUser(owner.user.id, async (tx) => {
      await selectWorkspace(tx, company.id);
      await tx.workspaceInvitation.create({ data: {
        organizationId: company.id, role: "CASHIER", email: cashier.email, invitedBy: owner.user.id,
        expiresAt: new Date(Date.now() + 60_000), tokenHash: createHash("sha256").update(token).digest("hex"),
      } });
      const ids = [];
      for (const branchId of [first, second]) {
        const lot = await tx.lot.create({ data: {
          organizationId: company.id, branchId, productId: product.id, code: "TANDA-01",
          expiresAt: new Date("2090-01-01"), quantity: 5,
        } });
        ids.push(lot.id);
      }
      return ids;
    });
    await json(await request("/api/v1/invitations/accept", cashier.cookie, { token }));

    const change = { id: randomUUID(), userId: cashier.user.id, branchIds: [first] };
    assert.equal((await request(`${ops}/team/access`, cashier.cookie, { ...change, branchIds: null })).status, 403);
    assert.equal((await request(`${ops}/team/access`, owner.cookie, { ...change, branchIds: [unrelated] })).status, 404);
    await json(await request(`${ops}/team/access`, owner.cookie, change));
    const access = await json(await request(`${org}/access`, cashier.cookie));
    assert.equal(access.role, "CASHIER");
    assert.equal(access.branchRestricted, true);
    assert.equal(access.industry, "FUEL");
    assert.equal(access.permissions.includes("products.manage_prices"), false);
    assert.equal((await request(`${ops}/catalog/products/${product.id}`, cashier.cookie, { sku: "CORE", name: "Producto de prueba", priceCents: 1 })).status, 403);
    const serializedProduct = await json(await request(`${ops}/catalog/products`, owner.cookie, {
      sku: "CORE-SERIAL", name: "Equipo serializado de prueba", priceCents: 500, trackLots: false, trackSerialized: true,
    }), 201);
    const serialIds = await asUser(owner.user.id, async (tx) => {
      await selectWorkspace(tx, company.id);
      const ids = [];
      for (const [branchId, serial] of [[first, "CORE-SN-01"], [second, "CORE-SN-02"]] as const) {
        const itemLot = await tx.lot.create({ data: {
          organizationId: company.id, branchId, productId: serializedProduct.id, code: serial, quantity: 1,
        } });
        const item = await tx.serializedItem.create({ data: {
          organizationId: company.id, productId: serializedProduct.id, branchId, lotId: itemLot.id,
          serial, status: "AVAILABLE",
        }, select: { id: true } });
        ids.push(item.id);
      }
      return ids;
    });
    assert.equal((await request(`${ops}/serialized-items?branch=${first}&product=${serializedProduct.id}`, cashier.cookie)).status, 200);
    assert.equal((await request(`${ops}/serialized-items?branch=${second}&product=${serializedProduct.id}`, cashier.cookie)).status, 404);
    assert.equal((await request(`${ops}/cash/open`, cashier.cookie, { id: randomUUID(), branchId: second, openingCents: 0 })).status, 404);
    assert.equal((await request(`${ops}/analytics/query`, cashier.cookie, { from: "2026-12-12", to: "2026-12-12", branches: [first] })).status, 403);
    assert.equal((await request(`${organizations}/${other.slug}/operations/analytics/dashboards`, cashier.cookie)).status, 404);
    const debtor = { id: randomUUID(), name: "Cliente de otra sucursal", kind: "COMPANY", legalName: "Cuenta de prueba", taxId: "CF",
      email: "cuenta-cross-branch@example.test", phone: "", creditEnabled: true, creditBlocked: false, creditLimitCents: 1000, creditTermsDays: 0, creditNotes: null };
    await json(await request(`${ops}/credit/customers`, owner.cookie, debtor), 201);
    const ownerShift = { id: randomUUID(), branchId: second, openingCents: 0 };
    await json(await request(`${ops}/cash/open`, owner.cookie, ownerShift));
    const priorBranchSale = await json(await request(`${ops}/sales`, owner.cookie, {
      id: randomUUID(), branchId: second, shiftId: ownerShift.id, customerId: debtor.id, creditCents: 1000, payments: [], tenderedCents: 0,
      items: [{ productId: product.id, quantity: 1, expectedCents: 1000 }],
    }));
    assert.equal(priorBranchSale.creditCents, 1000);
    const branchShift = { id: randomUUID(), branchId: first, openingCents: 100 };
    await json(await request(`${ops}/cash/open`, cashier.cookie, branchShift));
    await json(await request(`${ops}/cash/close`, cashier.cookie, { id: randomUUID(), shiftId: branchShift.id, countedCents: 100 }));
    const retryShift = { id: randomUUID(), branchId: first, openingCents: 0 };
    await json(await request(`${ops}/cash/open`, cashier.cookie, retryShift));
    assert.equal((await request(`${ops}/sales`, cashier.cookie, {
      id: randomUUID(), branchId: first, shiftId: retryShift.id, customerId: debtor.id, creditCents: 1000, payments: [], tenderedCents: 0,
      items: [{ productId: product.id, quantity: 1, expectedCents: 1000 }],
    })).status, 409);
    const serialForCashier = (await json(await request(`${ops}/serialized-items?branch=${first}&product=${serializedProduct.id}`, cashier.cookie))).items[0];
    assert.equal(serialForCashier.id, serialIds[0]);
    const serializedSale = await json(await request(`${ops}/sales`, cashier.cookie, {
      id: randomUUID(), branchId: first, shiftId: retryShift.id,
      items: [{ productId: serializedProduct.id, serializedItemId: serialForCashier.id, quantity: 1, expectedCents: 500 }],
      payments: [{ method: "CASH", amountCents: 500 }], tenderedCents: 500,
    }));
    assert.equal(serializedSale.items[0].serializedItem.serial, "CORE-SN-01");
    const soldSerials = await json(await request(`${ops}/serialized-items?branch=${first}&product=${serializedProduct.id}`, cashier.cookie));
    assert.equal(soldSerials.items.length, 0);
    const scopedStatement = await json(await request(`${ops}/credit/statement/${debtor.id}`, cashier.cookie));
    assert.equal(scopedStatement.obligations.length, 0);
    assert.equal(scopedStatement.customer.availableCents, 0);
    const scopedPortfolio = await json(await request(`${ops}/credit`, cashier.cookie));
    assert.equal(scopedPortfolio.totalAvailableCents, 0);
    assert.equal((await request(`${org}/lots/${lotIds[1]}`, cashier.cookie)).status, 404);
    assert.equal((await request(`${organizations}/${other.slug}/lots`, cashier.cookie)).status, 404);

    await asUser(cashier.user.id, async (tx) => {
      await selectWorkspace(tx, company.id);
      const [identity] = await tx.$queryRaw<{ role: string; bypass: boolean }[]>`
        SELECT current_user::text AS role, rolbypassrls AS bypass FROM pg_roles WHERE rolname = current_user
      `;
      assert.deepEqual(identity, { role: "operia_app", bypass: false });
      assert.deepEqual((await tx.branch.findMany({ select: { id: true } })).map(({ id }) => id), [first]);
      assert.deepEqual((await tx.lot.findMany({ where: { organizationId: company.id, productId: product.id }, select: { id: true } })).map(({ id }) => id), [lotIds[0]]);
      assert.deepEqual((await tx.serializedItem.findMany({ where: { organizationId: company.id }, select: { id: true } })).map(({ id }) => id), [serialIds[0]]);
      assert.deepEqual(await tx.$queryRaw`
        SELECT * FROM operia_analytics_sales(${company.id}::uuid,${first},DATE '2026-12-01',DATE '2026-12-12',true,true,true)
      `, []);
      assert.equal(await tx.workspaceEvent.count(), 0);
      const [change] = await tx.$queryRaw<{ saved: boolean }[]>`
        SELECT operia_manage_branch_access(${company.id}::uuid, ${cashier.user.id}, NULL) AS saved
      `;
      assert.equal(change.saved, false);
    });
    await asUser(owner.user.id, async (tx) => {
      await selectWorkspace(tx, company.id);
      const event = await tx.workspaceEvent.findFirstOrThrow({ where: { kind: "CASH_CLOSED", referenceId: branchShift.id } });
      assert.equal(event.actorId, cashier.user.id);
    });
    await assert.rejects(asUser(cashier.user.id, async (tx) => {
      await selectWorkspace(tx, company.id);
      await tx.$executeRaw`UPDATE "Membership" SET role = 'OWNER' WHERE "userId" = ${cashier.user.id}`;
    }));

    await json(await request(`${ops}/team/access`, owner.cookie, { ...change, id: randomUUID(), branchIds: null }));
    assert.equal((await json(await request(`${org}/access`, cashier.cookie))).branchRestricted, false);
  } finally {
    server.close();
    await once(server, "close");
    await db.$disconnect();
    await authPool.end();
  }
});
