import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("gestiona un contacto, imprime una cotización y convierte el cobro en una venta", async ({ browser, page }, info) => {
  const suffix = randomUUID().slice(0, 8);
  const slug = `comercial-e2e-${suffix}`;
  const org = `/api/v1/organizations/${slug}`;
  const operations = org + "/operations";
  const browserErrors: string[] = [];
  page.on("pageerror", (error) => browserErrors.push(error.message));
  await page.goto("/");
  await page.getByRole("button", { name: "Creá una cuenta" }).click();
  await page.getByRole("textbox", { name: "Nombre", exact: true }).fill("Operadora ficticia");
  await page.getByLabel("Correo electrónico").fill(`comercial-${suffix}@example.test`);
  await page.getByLabel("Contraseña").fill("clave-local-de-prueba");
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await page.getByLabel("Nombre comercial").fill("Comercio demostración");
  await page.getByLabel("Identificador del espacio").fill(slug);
  await page.getByRole("button", { name: "Crear empresa" }).click();

  await page.getByRole("button", { name: "CRM", exact: true }).click();
  await page.getByRole("button", { name: "Crear contacto" }).click();
  const contact = page.getByRole("dialog", { name: "Crear contacto" });
  await contact.getByLabel("Nombre del contacto").fill("Cliente ficticio");
  await contact.getByRole("button", { name: "Guardar" }).click();
  await page.getByRole("button", { name: "Ver perfil" }).click();
  await page.getByRole("button", { name: "Registrar actividad" }).click();
  const activity = page.getByRole("dialog", { name: "Registrar actividad" });
  await activity.getByLabel("Tipo").selectOption("TASK");
  await activity.getByLabel("Asunto").fill("Confirmar cantidad solicitada");
  await activity.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("region", { name: "Perfil del contacto" }).getByRole("strong").filter({ hasText: "Confirmar cantidad solicitada" })).toBeVisible();
  await page.getByRole("button", { name: "Crear oportunidad" }).click();
  const opportunity = page.getByRole("dialog", { name: "Crear oportunidad" });
  await opportunity.getByLabel("Asunto").fill("Oportunidad ficticia");
  await opportunity.getByRole("button", { name: "Guardar" }).click();
  await page.getByRole("button", { name: "Ver tablero" }).click();
  await expect(page.getByText("Oportunidad ficticia", { exact: true })).toBeVisible();

  const { branches } = await (await page.request.get(org + "/lots")).json();
  const branchId = branches[0].id;
  const imported = await page.request.post(operations + "/catalog/import", { headers: { origin: "http://localhost:3000" },
    data: { id: randomUUID(), branchId, rows: [{ sku: "LIB-E2E", name: "Libreta de prueba", priceCents: 1200, trackLots: false,
      opening: { quantity: 8, costCents: 400 } }] } });
  expect(imported.ok()).toBeTruthy();
  const opened = await page.request.post(operations + "/cash/open", { headers: { origin: "http://localhost:3000" },
    data: { id: randomUUID(), branchId, openingCents: 0 } });
  expect(opened.ok()).toBeTruthy();

  await page.getByRole("button", { name: "Cotizaciones", exact: true }).click();
  await page.getByRole("button", { name: "Crear cotización" }).click();
  const quote = page.getByRole("dialog", { name: "Crear cotización" });
  await quote.getByRole("combobox", { name: "Cliente", exact: true }).selectOption({ label: "Cliente ficticio" });
  const validThrough = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
  await quote.getByRole("combobox", { name: "Oportunidad asociada" }).selectOption({ label: "Oportunidad ficticia" });
  await quote.getByLabel("Válida hasta").fill(validThrough);
  await quote.getByRole("combobox", { name: "Artículo 1" }).selectOption({ label: "LIB-E2E · Libreta de prueba" });
  await quote.getByLabel("Cantidad 1").fill("2");
  await quote.getByRole("button", { name: "Guardar" }).click();
  await page.getByRole("button", { name: "Emitir cotización" }).click();
  await page.getByRole("dialog", { name: "Emitir cotización" }).getByRole("button", { name: "Guardar" }).click();
  await page.getByRole("button", { name: "Generar enlace" }).click();
  const url = await page.getByLabel("Enlace público").inputValue();
  const client = await browser.newPage();
  await client.goto(url);
  await expect(client.getByRole("heading", { name: "Cotización", exact: true })).toBeVisible();
  await expect(client.getByRole("rowheader", { name: /Libreta de prueba/ })).toBeVisible();
  await expect(client.getByText(/Total Q\s?24\.00/)).toBeVisible();
  const formattedDate = new Intl.DateTimeFormat("es-GT", { dateStyle: "long", timeZone: "America/Guatemala" })
    .format(new Date(validThrough + "T12:00:00-06:00"));
  await expect(client.getByText("Vigente hasta el " + formattedDate)).toBeVisible();
  await client.screenshot({ path: info.outputPath("cotizacion-publica.png"), fullPage: true });
  const printable = await client.pdf({ path: info.outputPath("cotizacion-demostracion.pdf"), format: "A4" });
  expect(printable.subarray(0, 5).toString()).toBe("%PDF-");

  await page.getByRole("button", { name: "Registrar aceptación" }).click();
  const accepted = page.getByRole("dialog", { name: "Registrar aceptación" });
  await accepted.getByLabel("Evidencia de la decisión").fill("Confirmación ficticia por llamada");
  await accepted.getByRole("button", { name: "Guardar" }).click();
  await page.getByRole("button", { name: "Registrar venta en efectivo" }).click();
  await page.getByRole("dialog", { name: "Registrar venta en efectivo" }).getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText(/Convertida en venta/).first()).toBeVisible();
  await client.reload();
  await expect(client.getByRole("main").getByRole("alert")).toContainText("Cotización no disponible");
  await client.close();

  await page.getByRole("button", { name: "Facturación FEL", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Documentos de prueba" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Configurar establecimiento" })).toBeEnabled();
  await page.screenshot({ path: info.outputPath("facturacion-fel.png"), fullPage: true });
  await page.getByRole("button", { name: "WhatsApp", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Canales vinculados" })).toBeVisible();
  await expect(page.getByText("Vinculá un número de Meta para recibir conversaciones.")).toBeVisible();
  await page.screenshot({ path: info.outputPath("bandeja-whatsapp.png"), fullPage: true });
  expect(browserErrors).toEqual([]);
});
