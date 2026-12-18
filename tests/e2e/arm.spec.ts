import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("publica una versión de ARM y prueba una cotización sin tocar stock", async ({ page }, info) => {
  const slug = "arm-e2e-" + randomUUID().slice(0, 8);
  await page.goto("/");
  await page.getByRole("button", { name: "Creá una cuenta" }).click();
  await page.getByRole("textbox", { name: "Nombre", exact: true }).fill("Operadora ARM de prueba");
  await page.getByLabel("Correo electrónico").fill(`${slug}@example.test`);
  await page.getByLabel("Contraseña").fill("clave-ficticia-para-e2e");
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await page.getByLabel("Nombre comercial").fill("Librería demostración");
  await page.getByLabel("Identificador del espacio").fill(slug);
  await page.getByRole("button", { name: "Crear empresa" }).click();
  await expect(page.getByRole("button", { name: "ARM", exact: true })).toBeVisible();
  const workspace = `/api/v1/organizations/${slug}`;
  const inventory = await page.request.get(workspace + "/lots");
  expect(inventory.status(), await inventory.text()).toBe(200);
  const { branches } = await inventory.json();
  const branchId = branches[0].id;
  const imported = await page.request.post(workspace + "/operations/catalog/import", {
    headers: { origin: "http://localhost:3000" },
    data: { id: randomUUID(), branchId, rows: [{ sku: "ARM-01", name: "Libreta de demostración", priceCents: 1250, trackLots: false,
      opening: { quantity: 8, costCents: 400 } }] },
  });
  expect(imported.status()).toBe(200);

  await page.getByRole("button", { name: "ARM", exact: true }).click();
  await page.getByRole("button", { name: "Guardar nueva versión" }).click();
  const config = page.getByRole("dialog", { name: "Guardar nueva versión" });
  await config.getByLabel("Nombre").fill("Asistente de librería");
  await config.getByRole("button", { name: "Guardar" }).click();
  await page.getByRole("button", { name: "Publicar o restaurar versión" }).click();
  await page.getByRole("dialog", { name: "Publicar o restaurar versión" }).getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText("Versión 1 activa · Supervisado")).toBeVisible();

  await page.getByRole("button", { name: "Probar en Playground" }).click();
  const playground = page.getByRole("dialog", { name: "Probar en Playground" });
  await playground.getByRole("combobox", { name: "Acción" }).selectOption("QUOTE");
  await playground.getByLabel("Producto, SKU o consulta").fill("ARM-01");
  await playground.getByLabel("Cantidad").fill("2");
  await playground.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText("Libreta de demostración")).toBeVisible();
  await expect(page.getByText(/2 unidades · Q\s?25\.00/)).toBeVisible();
  const quotes = await (await page.request.get(workspace + "/operations/crm/quotes")).json();
  expect(quotes.quotes).toHaveLength(0);
  await page.screenshot({ path: info.outputPath("arm-playground.png"), fullPage: true });
  await page.getByRole("button", { name: "Pausar agente" }).click();
  await expect(page.getByText("Pausado", { exact: true })).toBeVisible();
});
