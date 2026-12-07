import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("importa inventario, vende desde una caja real y verifica el arqueo", async ({ page }) => {
  const id = randomUUID().slice(0, 8);
  const errors: string[] = [];
  page.on("pageerror", (failure) => errors.push(failure.message));
  await page.goto("/");
  await page.getByRole("button", { name: "Creá una cuenta" }).click();
  await page.getByRole("textbox", { name: "Nombre", exact: true }).fill("Andrea Operaciones");
  await page.getByLabel("Correo electrónico").fill(`operacion-${id}@example.test`);
  await page.getByLabel("Contraseña").fill("clave-local-de-prueba");
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await page.getByLabel("Nombre comercial").fill("Farmacia de prueba");
  await page.getByLabel("Identificador del espacio").fill(`farmacia-e2e-${id}`);
  await page.getByRole("button", { name: "Crear empresa" }).click();
  await page.getByRole("button", { name: "Catálogo", exact: true }).click();
  await page.getByRole("button", { name: "Importar catálogo" }).click();
  const importer = page.getByRole("dialog", { name: "Importar catálogo" });
  await importer.getByLabel("Archivo de catálogo").setInputFiles({
    name: "catalogo.csv", mimeType: "text/csv",
    buffer: Buffer.from("SKU,Nombre,Precio (Q),Stock inicial,Lote inicial,Vencimiento inicial,Costo inicial (Q)\nGAS-01,Gasa de prueba,10.00,12,F001,2090-01-01,3.00"),
  });
  await importer.getByRole("button", { name: "Ver vista previa" }).click();
  await expect(importer.getByRole("status")).toContainText("1 filas válidas");
  await importer.getByRole("button", { name: "Confirmar importación" }).click();
  await expect(page.getByText("12 disponibles")).toBeVisible();

  await page.getByRole("button", { name: "Caja", exact: true }).click();
  await page.getByRole("button", { name: "Abrir caja" }).click();
  const opener = page.getByRole("dialog", { name: "Abrir caja" });
  await opener.getByLabel("Fondo inicial (Q)").fill("100.00");
  await opener.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("heading", { name: "Caja abierta" })).toBeVisible();

  await page.getByRole("button", { name: "Punto de venta", exact: true }).click();
  await page.getByRole("button", { name: "Agregar Gasa de prueba" }).click();
  await page.getByLabel("Efectivo recibido (Q)").fill("30.00");
  await page.getByRole("button", { name: "Confirmar venta" }).click();
  const ticket = page.getByRole("dialog", { name: /Ticket interno/ });
  await expect(ticket.getByText(/FEL pendiente/)).toBeVisible();
  await expect(ticket.getByText(/Q.?20\.00/)).toBeVisible();
  await ticket.getByRole("button", { name: "Cerrar ticket" }).click();

  await page.getByRole("button", { name: "Caja", exact: true }).click();
  await expect(page.locator(".fuel-quote")).toContainText(/Q.?110\.00/);
  await page.getByRole("button", { name: "Cerrar caja" }).click();
  const closer = page.getByRole("dialog", { name: "Cerrar caja" });
  await closer.getByLabel("Efectivo contado (Q)").fill("110.00");
  await closer.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("heading", { name: "Caja cerrada" })).toBeVisible();
  await expect(page.getByText(/Diferencia Q.?0\.00/)).toBeVisible();

  await page.getByRole("button", { name: "Reportes", exact: true }).click();
  await expect(page.getByText("Ventas netas", { exact: true })).toBeVisible();
  await expect(page.getByText("Unidades vendibles", { exact: true })).toBeVisible();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar Excel" }).click();
  const spreadsheet = await downloaded;
  expect(spreadsheet.suggestedFilename()).toBe("reporte-operia.xlsx");
  expect((await readFile(await spreadsheet.path())).subarray(0, 2).toString()).toBe("PK");
  const pdf = await page.pdf();
  expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
  await page.setViewportSize({ width: 390, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  expect(errors).toEqual([]);
});
