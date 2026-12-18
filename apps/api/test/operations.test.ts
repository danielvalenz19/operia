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
    const serializedProduct = await json(await send(`${ops}/catalog/products`, {
      name: "Teléfono serializado de prueba", sku: "TEL-SERIE-01", priceCents: 50000, trackLots: false, trackSerialized: true,
    }), 201);
    await json(await send(`${ops}/purchases`, {
      id: randomUUID(), branchId, supplierId: supplier.id, document: "TEL-REC-01", items: [{
        productId: serializedProduct.id, quantity: 2, unitCostCents: 30000, serializedItems: [
          { serial: "TEL-PRUEBA-001", imei: "111111111111111", imei2: "211111111111111" },
          { serial: "TEL-PRUEBA-002", imei: "222222222222222", imei2: "322222222222222" },
        ],
      }],
    }), 201);
    assert.equal((await json(await send(`${ops}/catalog?branch=${branchId}&q=TEL-SERIE-01`))).products[0].available, 2);
    assert.equal((await send(`${ops}/purchases`, {
      id: randomUUID(), branchId, supplierId: supplier.id, document: "TEL-REC-DUP", items: [{
        productId: serializedProduct.id, quantity: 1, unitCostCents: 30000,
        serializedItems: [{ serial: "TEL-PRUEBA-003", imei: "411111111111111", imei2: "111111111111111" }],
      }],
    })).status, 409);
    const serialized = (await json(await send(`${ops}/serialized-items?branch=${branchId}&product=${serializedProduct.id}`))).items;
    assert.equal(serialized.length, 2);
    const serializedAttempts = await Promise.all([randomUUID(), randomUUID()].map((id) => send(`${ops}/sales`, {
      id, branchId, shiftId: nextShift.id,
      items: [{ productId: serializedProduct.id, serializedItemId: serialized[0].id, quantity: 1, expectedCents: 50000 }],
      payments: [{ method: "CASH", amountCents: 50000 }], tenderedCents: 50000,
    })));
    assert.deepEqual(serializedAttempts.map((response) => response.status).sort(), [200, 409]);
    const serializedSale = await json(serializedAttempts.find((response) => response.ok)!);
    assert.equal(serializedSale.items[0].serializedItem.serial, serialized[0].serial);
    assert.equal((await json(await send(`${ops}/catalog?branch=${branchId}&q=TEL-SERIE-01`))).products[0].available, 1);
    assert.equal((await send(`${ops}/sales`, {
      id: randomUUID(), branchId, shiftId: nextShift.id,
      items: [{ productId: serializedProduct.id, serializedItemId: serialized[0].id, quantity: 1, expectedCents: 50000 }],
      payments: [{ method: "CASH", amountCents: 50000 }], tenderedCents: 50000,
    })).status, 409);
    await json(await send(`${ops}/sales/returns`, {
      id: randomUUID(), saleId: serializedSale.id, shiftId: nextShift.id, reason: "Inspección de unidad de prueba",
      items: [{ lineId: serializedSale.items[0].id, quantity: 1 }],
    }));
    assert.equal((await json(await send(`${ops}/sales/${serializedSale.id}`))).items[0].serializedItem.serial, serialized[0].serial);
    assert.equal((await json(await send(`${ops}/catalog?branch=${branchId}&q=TEL-SERIE-01`))).products[0].available, 1);
    const serialLot = (await json(await send(`${org}/lots?branch=${branchId}&q=TEL-SERIE-01`))).lots.find((lot: { quarantined: boolean }) => !lot.quarantined);
    const serializedTransfer = { id: randomUUID(), lotId: serialLot.id, destinationId: newBranch.id, quantity: 1,
      serializedItemIds: [serialized[1].id], reason: "Traslado de teléfono de prueba" };
    await json(await send(`${ops}/stock/transfers`, serializedTransfer));
    const pendingTransfer = (await json(await send(`${ops}/stock/transfers`))).transfers.find((item: { id: string }) => item.id === serializedTransfer.id);
    assert.equal(pendingTransfer.serializedItems[0].status, "IN_TRANSIT");
    await json(await send(`${ops}/stock/transfers/receive`, {
      id: randomUUID(), transferId: serializedTransfer.id, received: 1, serializedItemIds: [serialized[1].id],
    }));
    const arrived = (await json(await send(`${ops}/serialized-items?branch=${newBranch.id}&product=${serializedProduct.id}`))).items;
    assert.equal(arrived.length, 1);
    assert.equal(arrived[0].serial, serialized[1].serial);
    const transferShift = { id: randomUUID(), branchId: newBranch.id, openingCents: 0 };
    await json(await send(`${ops}/cash/open`, transferShift));
    const transferredSale = await json(await send(`${ops}/sales`, {
      id: randomUUID(), branchId: newBranch.id, shiftId: transferShift.id,
      items: [{ productId: serializedProduct.id, serializedItemId: arrived[0].id, quantity: 1, expectedCents: 50000 }],
      payments: [{ method: "CASH", amountCents: 50000 }], tenderedCents: 50000,
    }));
    assert.equal(transferredSale.items[0].serializedItem.serial, serialized[1].serial);
    const fashionProduct = await json(await send(`${ops}/catalog/products`, {
      name: "Camiseta de prueba", sku: "CAMISETA-BASE", priceCents: 1000, trackLots: false,
    }), 201);
    const fashionVariant = await json(await send(`${ops}/catalog/products/${fashionProduct.id}/variants`, {
      code: "CAM-ROJA-S", name: "Roja · S", barcode: "CAMRJS01", attributes: { Color: "Rojo", Talla: "S" }, priceCents: 1200, unitCostCents: 700,
    }), 201);
    assert.equal((await send(`${ops}/catalog/products/${fashionProduct.id}/variants`, {
      code: "CAM-ROJA-S-2", name: "Roja S repetida", attributes: { Talla: "S", Color: "Rojo" }, priceCents: 1200,
    })).status, 409);
    await json(await send(`${ops}/purchases`, {
      id: randomUUID(), branchId, supplierId: supplier.id, document: "CAM-REC-01", items: [{
        productId: fashionProduct.id, variantId: fashionVariant.id, quantity: 5, unitCostCents: 700,
      }],
    }), 201);
    const fashionCatalog = (await json(await send(`${ops}/catalog?branch=${branchId}&q=CAM-ROJA-S`))).products[0];
    assert.equal(fashionCatalog.variants[0].available, 5);
    const fashionSale = await json(await send(`${ops}/sales`, {
      id: randomUUID(), branchId, shiftId: nextShift.id,
      items: [{ productId: fashionProduct.id, variantId: fashionVariant.id, quantity: 1, expectedCents: 1200 }],
      payments: [{ method: "CASH", amountCents: 1200 }], tenderedCents: 1200,
    }));
    assert.equal(fashionSale.items[0].productName, "Camiseta de prueba · Roja · S");
    assert.equal((await json(await send(`${ops}/catalog?branch=${branchId}&q=CAM-ROJA-S`))).products[0].variants[0].available, 4);
    const hybridProduct = await json(await send(`${ops}/catalog/products`, {
      name: "Teléfono con variante de prueba", sku: "TEL-VAR-SERIE", priceCents: 0, trackLots: false, trackSerialized: true,
    }), 201);
    const hybridVariant = await json(await send(`${ops}/catalog/products/${hybridProduct.id}/variants`, {
      code: "TEL-VAR-128", name: "Negro · 128 GB", attributes: { Color: "Negro", Almacenamiento: "128 GB" }, priceCents: 25000,
    }), 201);
    await json(await send(`${ops}/purchases`, {
      id: randomUUID(), branchId, supplierId: supplier.id, document: "TEL-VAR-REC-01", items: [{
        productId: hybridProduct.id, variantId: hybridVariant.id, quantity: 1, unitCostCents: 16000,
        serializedItems: [{ serial: "TEL-VAR-PRUEBA-01", imei: "711111111111111", imei2: "811111111111111" }],
      }],
    }), 201);
    const hybridItem = (await json(await send(`${ops}/serialized-items?branch=${branchId}&product=${hybridProduct.id}`))).items[0];
    assert.equal(hybridItem.variantId, hybridVariant.id);
    const hybridSale = await json(await send(`${ops}/sales`, {
      id: randomUUID(), branchId, shiftId: nextShift.id,
      items: [{ productId: hybridProduct.id, variantId: hybridVariant.id, serializedItemId: hybridItem.id, quantity: 1, expectedCents: 25000 }],
      payments: [{ method: "CASH", amountCents: 25000 }], tenderedCents: 25000,
    }));
    assert.equal(hybridSale.items[0].variantId, hybridVariant.id);
    assert.equal(hybridSale.items[0].serializedItem.serial, "TEL-VAR-PRUEBA-01");
    assert.equal((await json(await send(`${ops}/catalog?branch=${branchId}&q=TEL-VAR-128`))).products[0].variants[0].available, 0);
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
    const creditImport = await json(await send(`${ops}/catalog/import`, {
      id: randomUUID(), branchId, rows: [{ sku: "CREDITO-1000", name: "Equipo de prueba", priceCents: 100000, trackLots: false,
        opening: { quantity: 3, costCents: 50000 } }],
    }));
    assert.equal(creditImport.created, 1);
    const creditProduct = (await json(await send(`${ops}/catalog?q=CREDITO-1000&branch=${branchId}`))).products[0];
    const debtor = { id: randomUUID(), name: "Cliente con crédito", kind: "COMPANY", legalName: "Comercial de prueba", taxId: "CF",
      email: "credito@example.test", phone: "", creditEnabled: true, creditBlocked: false, creditLimitCents: 200000, creditTermsDays: 30, creditNotes: null };
    await json(await send(`${ops}/credit/customers`, debtor), 201);
    const creditSale = await json(await send(`${ops}/sales`, {
      id: randomUUID(), branchId, shiftId: nextShift.id, customerId: debtor.id, creditCents: 100000, payments: [], tenderedCents: 0,
      items: [{ productId: creditProduct.id, quantity: 1, expectedCents: 100000 }],
    }));
    assert.equal(creditSale.totalCents, 100000);
    assert.equal(creditSale.creditCents, 100000);
    const beforeCollection = await json(await send(`${ops}/cash?branch=${branchId}`));
    const payment = { id: randomUUID(), customerId: debtor.id, branchId, amountCents: 40000, method: "CASH", cashShiftId: nextShift.id };
    const collected = await json(await send(`${ops}/credit/payments`, payment), 201);
    assert.equal(collected.appliedCents, 40000);
    assert.equal((await json(await send(`${ops}/credit/payments`, payment), 201)).id, collected.id);
    const statement = await json(await send(`${ops}/credit/statement/${debtor.id}`));
    assert.equal(statement.balanceCents, 60000);
    assert.equal(statement.obligations[0].amountCents, 100000);
    assert.equal(statement.obligations[0].settledCents, 40000);
    const afterCollection = await json(await send(`${ops}/cash?branch=${branchId}`));
    assert.equal(afterCollection.current.expectedCents - beforeCollection.current.expectedCents, 40000);
    assert.equal((await send(`${ops}/credit/payments`, { ...payment, id: randomUUID(), amountCents: 60001 })).status, 409);
    const businessDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Guatemala" }).format(new Date());
    const expenseCash = { id: randomUUID(), branchId, cashShiftId: nextShift.id, category: "Servicios", description: "Conexión de prueba",
      amountCents: 1000, businessDate, method: "CASH" };
    await json(await send(`${ops}/expenses`, expenseCash), 201);
    const expenseTransfer = { id: randomUUID(), branchId, cashShiftId: null, category: "Mantenimiento", description: "Revisión de equipo de prueba",
      amountCents: 4000, businessDate, method: "TRANSFER", reference: "DOC-PRUEBA" };
    await json(await send(`${ops}/expenses`, expenseTransfer), 201);
    const afterExpenses = await json(await send(`${ops}/cash?branch=${branchId}`));
    assert.equal(afterCollection.current.expectedCents - afterExpenses.current.expectedCents, 1000);
    const report = await json(await send(`${ops}/reports?branch=${branchId}&from=${businessDate}&to=${businessDate}`));
    assert.equal(report.expensesCents, 5000);
    assert.equal(report.cashExpensesCents, 1000);
    assert.equal(report.nonCashExpensesCents, 4000);
    assert.ok(report.collectionsCents >= 40000);
    const slice = { from: businessDate, to: businessDate, branches: [branchId], comparison: "previous" };
    const analytics = await json(await send(`${ops}/analytics/query`, slice));
    assert.equal(analytics.collectionsCents, 40000);
    assert.equal(analytics.expensesCents, 5000);
    assert.equal(analytics.sales.netCents, report.netCents);
    assert.equal(analytics.portfolio.outstandingCents, 60000);
    assert.equal(analytics.portfolio.topDebtors[0].balanceCents, 60000);
    assert.ok(analytics.rankings.some((row: { label: string }) => row.label.includes("CAM-ROJA-S")));
    assert.equal(analytics.comparison.sales.netCents, 0);
    const priorDate = new Date(Date.parse(businessDate) - 86400000).toISOString().slice(0, 10);
    const before = await json(await send(`${ops}/analytics/query`, { ...slice, from: priorDate, to: priorDate }));
    assert.equal(before.portfolio.outstandingCents, 0);
    assert.equal(before.collectionsCents, 0);
    assert.equal((await send(`${ops}/analytics/query`, { ...slice, branches: [randomUUID()] })).status, 404);
    assert.equal((await send(`${ops}/analytics/query`, { ...slice, sql: "una consulta inválida" })).status, 400);
    const exportFile = await send(`${ops}/analytics/query?format=csv`, slice);
    assert.equal(exportFile.status, 200);
    assert.match(await exportFile.text(), /"Ventas netas","GTQ"/);
    const layout = {
      id: randomUUID(), name: "Panel de prueba", version: 0, isDefault: true,
      widgets: [{ id: randomUUID(), title: "Ventas de prueba", metric: "netCents", dimension: "day", view: "line", width: "full" }],
    };
    const savedPanel = await json(await send(`${ops}/analytics/dashboards`, layout), 201);
    assert.equal(savedPanel.version, 1);
    assert.deepEqual((await json(await send(`${ops}/analytics/dashboards`))).dashboards[0].widgets, savedPanel.widgets);
    assert.equal((await send(`${ops}/analytics/dashboards`, layout)).status, 409);
    await json(await send(`${ops}/analytics/dashboards/delete`, { id: savedPanel.id, version: savedPanel.version }));
    await json(await send(`${ops}/purchases`, {
      id: randomUUID(), branchId, supplierId: supplier.id, document: "CAM-COSTO-POSTERIOR",
      items: [{ productId: fashionProduct.id, variantId: fashionVariant.id, quantity: 1, unitCostCents: 1100 }],
    }), 201);
    const afterCostUpdate = await json(await send(`${ops}/analytics/query`, slice));
    assert.equal(afterCostUpdate.sales.retailKnownCostCents, analytics.sales.retailKnownCostCents);
    assert.equal(afterCostUpdate.sales.retailMarginCents, analytics.sales.retailMarginCents);
    const capped = { ...debtor, id: randomUUID(), name: "Cliente con límite", email: "limite@example.test", creditLimitCents: 100000 };
    await json(await send(`${ops}/credit/customers`, capped), 201);
    const attempts = await Promise.all([randomUUID(), randomUUID()].map((id) => send(`${ops}/sales`, {
      id, branchId, shiftId: nextShift.id, customerId: capped.id, creditCents: 100000, payments: [], tenderedCents: 0,
      items: [{ productId: creditProduct.id, quantity: 1, expectedCents: 100000 }],
    })));
    assert.deepEqual(attempts.map((response) => response.status).sort(), [200, 409]);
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
    assert.equal((await sendLive(paid, "duplicateIntent")).status, 200);
    assert.equal((await sendLive({ ...paid, id: `in_renewal${suffix}` }, "renewed")).status, 200);
    const payments = (await json(await send(`${ops}/integrations/billing/live/payments`))).payments;
    assert.deepEqual(new Set(payments.map((entry: { intentId: string }) => entry.intentId)), new Set([paid.id, `in_renewal${suffix}`]));
    assert.equal(payments.length, 2);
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
