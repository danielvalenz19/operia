import { randomUUID } from "node:crypto";
import { test, expect, type APIRequestContext } from "@playwright/test";

async function linkFromInbox(client: APIRequestContext, email: string, subject: string) {
  const search = new URL("http://127.0.0.1:8025/api/v1/search");
  search.searchParams.set("query", `to:${email}`);
  let found: string | undefined;
  await expect.poll(async () => {
    const response = await client.get(search.href);
    const body = await response.json() as { messages: { ID: string; Subject: string }[] };
    found = body.messages.find((candidate) => candidate.Subject === subject)?.ID;
    return !!found;
  }).toBe(true);
  const result = await client.get(`http://127.0.0.1:8025/api/v1/message/${found}`);
  const data = await result.json() as { Text: string };
  const url = data.Text.match(/http:\/\/localhost:3000\/[^\s]+/)?.[0];
  expect(url).toBeTruthy();
  return url!;
}

test("verifica correo, acepta una invitación y recupera el acceso en Mailpit", async ({ page, browser, request }) => {
  const run = randomUUID().slice(0, 7);
  const owner = `propietaria-${run}@example.test`;
  const invited = `inventario-${run}@example.test`;
  const initial = "clave-local-de-prueba";
  const next = "otra-clave-de-prueba";
  await page.goto("/");
  async function register(tab: typeof page, name: string, email: string) {
    await tab.getByRole("button", { name: "Creá una cuenta" }).click();
    await tab.getByRole("textbox", { name: "Nombre", exact: true }).fill(name);
    await tab.getByLabel("Correo electrónico").fill(email);
    await tab.getByLabel("Contraseña").fill(initial);
    await tab.getByRole("button", { name: "Crear cuenta" }).click();
  }

  await register(page, "Propietaria demo", owner);
  await page.getByLabel("Nombre comercial").fill("Farmacia equipo");
  await page.getByLabel("Identificador del espacio").fill(`equipo-${run}`);
  await page.getByRole("button", { name: "Crear empresa" }).click();
  await page.getByRole("button", { name: "Configuración" }).click();
  await page.getByRole("button", { name: "Invitar a inventario" }).click();
  const form = page.getByRole("dialog", { name: "Invitar a inventario" });
  await form.getByLabel("Correo de la persona invitada").fill(invited);
  await form.getByRole("button", { name: "Guardar" }).click();

  const inviteLink = await linkFromInbox(request, invited, "Invitación al equipo de Cuadrevo");
  const workerContext = await browser.newContext();
  const worker = await workerContext.newPage();
  try {
    await worker.goto(inviteLink);
    await register(worker, "Inventario demo", invited);
    await expect(worker.getByRole("heading", { name: "Invitación a Cuadrevo" })).toBeVisible();
    const verify = await linkFromInbox(request, invited, "Verificá tu correo en Cuadrevo");
    await worker.goto(verify);
    await worker.getByRole("button", { name: "Aceptar invitación" }).click();
    await expect(worker.getByRole("heading", { name: "Lotes y vencimientos" })).toBeVisible();
    await expect(worker.getByRole("button", { name: "Caja", exact: true })).toHaveCount(0);
    const response = await worker.request.get(`http://localhost:3000/api/v1/organizations/equipo-${run}/operations/settings`);
    expect(response.status()).toBe(403);

    await worker.getByRole("button", { name: "Cerrar sesión" }).click();
    await worker.getByRole("link", { name: "Olvidé mi contraseña" }).click();
    await worker.getByLabel("Correo electrónico").fill(invited);
    await worker.getByRole("button", { name: "Enviar enlace" }).click();
    const reset = await linkFromInbox(request, invited, "Restablecé tu contraseña de Cuadrevo");
    await worker.goto(reset);
    await worker.getByLabel("Nueva contraseña").fill(next);
    await worker.getByLabel("Confirmar contraseña").fill(next);
    await worker.getByRole("button", { name: "Cambiar contraseña" }).click();
    await expect(worker.getByRole("status")).toContainText("Contraseña actualizada");
    await worker.getByRole("link", { name: "Volver a iniciar sesión" }).click();
    await worker.getByLabel("Correo electrónico").fill(invited);
    await worker.getByLabel("Contraseña").fill(next);
    await worker.getByRole("button", { name: "Ingresar" }).click();
    await expect(worker.getByRole("heading", { name: "Lotes y vencimientos" })).toBeVisible();

    const orgPath = `/api/v1/organizations/equipo-${run}`;
    const lots = await page.request.get(`${orgPath}/lots`);
    expect(lots.ok()).toBe(true);
    const { branches } = await lots.json();
    const imported = await page.request.post(`${orgPath}/operations/catalog/import`, {
      headers: { origin: "http://localhost:3000" },
      data: {
        id: randomUUID(), branchId: branches[0].id,
        rows: [{ sku: "VENTA-01", name: "Producto de caja", priceCents: 500, trackLots: false, opening: { quantity: 2, costCents: 200 } }],
      },
    });
    expect(imported.ok()).toBe(true);

    const cashierEmail = `caja-${run}@example.test`;
    await page.getByRole("button", { name: "Invitar a caja" }).click();
    const cashierForm = page.getByRole("dialog", { name: "Invitar a caja" });
    await cashierForm.getByLabel("Correo de la persona invitada").fill(cashierEmail);
    await cashierForm.getByRole("button", { name: "Guardar" }).click();
    const cashierContext = await browser.newContext();
    try {
      const cashier = await cashierContext.newPage();
      await cashier.goto(await linkFromInbox(request, cashierEmail, "Invitación al equipo de Cuadrevo"));
      await register(cashier, "Cajera demo", cashierEmail);
      await expect(cashier.getByRole("heading", { name: "Invitación a Cuadrevo" })).toBeVisible();
      await cashier.goto(await linkFromInbox(request, cashierEmail, "Verificá tu correo en Cuadrevo"));
      await cashier.getByRole("button", { name: "Aceptar invitación" }).click();
      await expect(cashier.getByRole("heading", { name: "Punto de venta" })).toBeVisible();
      await expect(cashier.getByRole("button", { name: "Compras", exact: true })).toHaveCount(0);
      await cashier.getByRole("button", { name: "Ir a Caja" }).click();
      await cashier.getByRole("button", { name: "Abrir caja" }).click();
      const opening = cashier.getByRole("dialog", { name: "Abrir caja" });
      await opening.getByRole("button", { name: "Guardar" }).click();
      await expect(cashier.getByRole("heading", { name: "Caja abierta" })).toBeVisible();

      await cashier.getByRole("button", { name: "Punto de venta", exact: true }).click();
      await cashier.getByRole("button", { name: "Agregar Producto de caja" }).click();
      await cashier.getByRole("button", { name: "Confirmar venta" }).click();
      const ticket = cashier.getByRole("dialog", { name: /Ticket interno/ });
      await ticket.getByRole("button", { name: "Cerrar ticket" }).click();

      await cashier.getByRole("button", { name: "Caja", exact: true }).click();
      await cashier.getByRole("button", { name: "Cerrar caja" }).click();
      const close = cashier.getByRole("dialog", { name: "Cerrar caja" });
      await close.getByLabel("Efectivo contado (Q)").fill("5.00");
      await close.getByRole("button", { name: "Guardar" }).click();
      await expect(cashier.getByRole("heading", { name: "Caja cerrada" })).toBeVisible();
    } finally { await cashierContext.close(); }

  } finally {
    await workerContext.close();
  }
});
