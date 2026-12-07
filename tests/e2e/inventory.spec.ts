import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("registro, empresa y consulta de lotes desde el navegador", async ({ page }) => {
  const id = randomUUID().slice(0, 8);
  const email = `web-${id}@example.test`;
  const password = "clave-local-de-prueba";
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/");
  await page.getByRole("button", { name: "Creá una cuenta" }).click();
  await page.getByRole("textbox", { name: "Nombre", exact: true }).fill("Andrea López");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Crear cuenta" }).click();

  await page.getByLabel("Nombre comercial").fill("Farmacia Central");
  await page.getByLabel("Identificador del espacio").fill(`farmacia-central-${id}`);
  await page.getByRole("button", { name: "Crear empresa" }).click();
  await expect(page.getByText("Todavía no hay lotes registrados.")).toBeVisible();

  const entry = page.getByRole("button", { name: "Registrar entrada" });
  const dialog = page.getByRole("dialog");
  await entry.focus();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(entry).toBeFocused();

  await entry.click();
  await dialog.getByLabel("Producto", { exact: true }).fill("Gasa estéril");
  await dialog.getByLabel("SKU").fill("GASA-001");
  await dialog.getByLabel("Código de lote").fill("LT-026");
  await dialog.getByLabel("Vencimiento").fill("2000-01-01");
  await dialog.getByLabel("Unidades").fill("24");
  await dialog.getByRole("button", { name: "Guardar entrada" }).click();
  const row = page.getByRole("row").filter({ hasText: "LT-026" });
  await expect(page.getByText("Entrada registrada.")).toBeVisible();
  await expect(row).toContainText("Vencido");
  await expect(row).toContainText("24");

  await row.getByRole("button", { name: /Ver lote LT-026/ }).click();
  await expect(dialog.getByText("+24 unidades")).toBeVisible();
  await dialog.getByRole("button", { name: "Cerrar detalle" }).click();
  await expect(dialog).toBeHidden();

  await page.getByLabel("Buscar producto o lote").fill("desconocido");
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await expect(page.getByText("Ningún lote coincide con los filtros.")).toBeVisible();
  await page.getByRole("button", { name: "Limpiar filtros" }).click();
  await expect(row).toBeVisible();
  const status = page.getByRole("combobox", { name: "Estado", exact: true });
  await status.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("listbox")).toBeVisible();
  if (process.env.OPERIA_SHOTS) await page.screenshot({ path: `${process.env.OPERIA_SHOTS}/inventory-status.png` });
  await page.keyboard.press("Escape");
  await expect(status).toBeFocused();
  await status.press("Enter");
  await page.keyboard.press("End");
  await expect(page.getByRole("option", { name: "Vigente", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Ningún lote coincide con los filtros.")).toBeVisible();
  await status.click();
  await page.getByRole("option", { name: "Vencido", exact: true }).click();
  await expect(row).toBeVisible();

  const organization = page.getByRole("combobox", { name: "Empresa", exact: true });
  await organization.click();
  if (process.env.OPERIA_SHOTS) await page.screenshot({ path: `${process.env.OPERIA_SHOTS}/inventory-company.png` });
  await page.getByRole("option", { name: "Crear otra empresa" }).click();
  await page.getByLabel("Nombre comercial").fill("Farmacia Norte");
  await page.getByLabel("Identificador del espacio").fill(`farmacia-norte-${id}`);
  await page.getByRole("button", { name: "Crear empresa" }).click();
  await expect(page.getByText("Todavía no hay lotes registrados.")).toBeVisible();
  await organization.click();
  await page.getByRole("option", { name: "Farmacia Central", exact: true }).click();
  await expect(row).toBeVisible();

  await page.reload();
  await expect(row).toBeVisible();
  await expect(page.getByRole("complementary")).toHaveCount(1);
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const sizes = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth }));
    expect(sizes.scroll).toBe(sizes.width);
    if (process.env.OPERIA_SHOTS && [1440, 390].includes(width)) {
      await page.screenshot({ path: `${process.env.OPERIA_SHOTS}/inventory-${width}.png` });
    }
  }
  const module = page.getByRole("combobox", { name: "Módulo", exact: true });
  await module.click();
  await page.getByRole("option", { name: "Catálogo", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Catálogo", exact: true })).toBeVisible();
  await module.click();
  await page.getByRole("option", { name: "Inventario", exact: true }).click();
  await expect(row).toBeVisible();

  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page.getByRole("heading", { name: "Iniciá sesión" })).toBeVisible();
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(row).toBeVisible();
  expect(errors).toEqual([]);
});
