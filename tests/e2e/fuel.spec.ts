import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("activa Gasolineras y conserva el precio histórico al abonar", async ({ page }) => {
  const id = randomUUID().slice(0, 8);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page.getByRole("button", { name: "Creá una cuenta" }).click();
  await page.getByRole("textbox", { name: "Nombre", exact: true }).fill("Lucía Prueba");
  await page.getByLabel("Correo electrónico").fill(`gas-${id}@example.test`);
  await page.getByLabel("Contraseña").fill("clave-local-de-prueba");
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await page.getByLabel("Nombre comercial").fill("Combustibles de prueba");
  await page.getByLabel("Identificador del espacio").fill(`combustibles-${id}`);
  await page.getByRole("button", { name: "Crear empresa" }).click();
  await page.getByRole("button", { name: "Gasolineras", exact: true }).click();
  await page.getByRole("button", { name: "Activar Gasolineras", exact: true }).click();
  const activation = page.getByRole("dialog", { name: "Activar Gasolineras" });
  await activation.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("heading", { name: "Precios vigentes" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Cuentas por cobrar" })).toHaveCount(0);
  await page.getByRole("button", { name: "Configurar crédito" }).click();
  const settings = page.getByRole("dialog", { name: "Configurar crédito" });
  await settings.getByRole("checkbox", { name: "Permitir ventas a crédito" }).check();
  await settings.getByRole("button", { name: "Guardar" }).click();

  await page.getByRole("button", { name: "Agregar estación" }).click();
  const station = page.getByRole("dialog", { name: "Agregar estación" });
  await station.getByLabel("Nombre de la estación").fill("Estación Norte");
  await station.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("combobox", { name: "Estación", exact: true })).toHaveValue(/^[0-9a-f-]{36}$/);
  await expect(page.locator("#fuel-station option:checked")).toHaveText("Estación Norte");

  await page.getByRole("button", { name: "Registrar entrada" }).click();
  const receipt = page.getByRole("dialog", { name: "Registrar entrada" });
  await receipt.getByLabel("Galones recibidos").fill("500.125");
  await receipt.getByLabel("Proveedor").fill("Distribuidora de prueba");
  await receipt.getByLabel("Referencia (opcional)").fill("ENT-001");
  await receipt.getByRole("button", { name: "Guardar" }).click();
  const movements = page.getByRole("region", { name: "Entradas y salidas" });
  await expect(movements.getByText("500.125 gal recibidos")).toBeVisible();
  await movements.getByText("Recepciones del día").click();
  await expect(movements.getByText("Distribuidora de prueba")).toBeVisible();

  const customer = page.getByRole("dialog", { name: "Agregar cliente" });
  await page.getByRole("button", { name: "Agregar cliente" }).click();
  await customer.getByLabel("Nombre del cliente o flotilla").fill("Flotilla de prueba");
  await customer.getByLabel("Límite de crédito (Q)").fill("1000");
  await customer.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText("Flotilla de prueba", { exact: true })).toBeVisible();

  async function setPrice(value: string) {
    await page.getByRole("button", { name: "Cambiar precio" }).click();
    const dialog = page.getByRole("dialog", { name: "Cambiar precio" });
    await dialog.getByLabel("Precio por galón (Q)").fill(value);
    await dialog.getByRole("button", { name: "Guardar" }).click();
    await expect(page.locator(".fuel-price-grid")).toContainText(new RegExp(`Q.?${value}\\.00`));
  }

  async function sellOnCredit(value: string) {
    await page.getByRole("button", { name: "Registrar despacho" }).click();
    const dialog = page.getByRole("dialog", { name: "Registrar despacho" });
    await dialog.getByLabel("Galones", { exact: true }).fill("10");
    await dialog.locator("select").nth(1).selectOption("credit");
    await dialog.locator("select[name=customerId]").selectOption({ label: "Flotilla de prueba" });
    await expect(dialog.getByText(new RegExp(`Q.?${value}\\.00`))).toBeVisible();
    await dialog.getByRole("button", { name: "Guardar" }).click();
    await expect(dialog).toBeHidden();
  }

  await setPrice("30");
  await sellOnCredit("300");
  await setPrice("32");
  await sellOnCredit("320");
  await expect(movements.getByText("20 gal despachados")).toBeVisible();
  await page.getByRole("button", { name: "Estado de cuenta de Flotilla de prueba" }).click();
  const statement = page.getByRole("dialog", { name: "Estado de cuenta", exact: true });
  const firstSale = statement.locator(".statement-list > li").filter({ hasText: /30\.00 por galón/ });
  await expect(firstSale).toContainText(/Q.?300\.00/);
  await firstSale.getByRole("button", { name: "Registrar abono" }).click();
  const payment = page.getByRole("dialog", { name: "Registrar abono" });
  await payment.getByLabel("Importe del abono (Q)").fill("200");
  await payment.getByRole("button", { name: "Guardar" }).click();
  await expect(firstSale).toContainText(/Pendiente Q.?100\.00/);
  await expect(firstSale).toContainText(/Abono Q.?200\.00/);
  await statement.getByRole("button", { name: "Cerrar estado de cuenta" }).click();
  await expect(page.getByRole("region", { name: "Cuentas por cobrar" })).toContainText(/Q.?420\.00/);
  await page.getByRole("combobox", { name: "Estación", exact: true }).selectOption({ label: "Sucursal principal" });
  await expect(page.locator(".fuel-price-grid")).toContainText("Sin precio");
  await expect(movements.getByText("500.125 gal recibidos")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Cuentas por cobrar" })).toContainText(/Q.?420\.00/);

  await page.getByRole("combobox", { name: "Estación", exact: true }).selectOption({ label: "Estación Norte" });
  await expect(page.locator(".fuel-price-grid")).toContainText(/Q.?32\.00/);
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    if (process.env.OPERIA_SHOTS && width !== 320) {
      await page.screenshot({ path: `${process.env.OPERIA_SHOTS}/fuel-${width}.png` });
    }
  }
  expect(errors).toEqual([]);
});
