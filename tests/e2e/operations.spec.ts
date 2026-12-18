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

  await page.getByRole("button", { name: "Nuevo producto" }).click();
  const serializedProductForm = page.getByRole("dialog", { name: "Nuevo producto" });
  await serializedProductForm.getByLabel("Nombre del producto").fill("Teléfono serializado E2E");
  await serializedProductForm.getByLabel("SKU").fill("TEL-E2E-01");
  await serializedProductForm.getByLabel("Unidad base").fill("Unidad");
  await serializedProductForm.getByLabel("Precio por unidad (Q)").fill("500");
  await serializedProductForm.getByLabel("Stock mínimo").fill("0");
  await serializedProductForm.getByLabel("Controlar por lote y vencimiento").uncheck();
  await serializedProductForm.getByLabel("Controlar cada unidad por serie o IMEI").check();
  await serializedProductForm.getByRole("button", { name: "Guardar" }).click();

  await page.getByRole("button", { name: "Compras", exact: true }).click();
  await page.getByRole("button", { name: "Agregar proveedor" }).click();
  const supplierForm = page.getByRole("dialog", { name: "Agregar proveedor" });
  await supplierForm.getByLabel("Nombre del proveedor").fill("Proveedor serializado de prueba");
  await supplierForm.getByRole("button", { name: "Guardar" }).click();
  await page.getByRole("button", { name: "Recibir compra" }).click();
  const serializedReceipt = page.getByRole("dialog", { name: "Recibir compra" });
  await serializedReceipt.getByLabel("Proveedor").selectOption({ label: "Proveedor serializado de prueba" });
  await serializedReceipt.getByLabel("No. de documento").fill("TEL-E2E-REC-01");
  await serializedReceipt.getByLabel("Buscar por nombre o SKU").fill("TEL-E2E-01");
  await serializedReceipt.getByLabel("Producto del catálogo").selectOption({ label: "Teléfono serializado E2E · TEL-E2E-01" });
  await serializedReceipt.getByRole("spinbutton", { name: "Unidades recibidas" }).fill("2");
  await serializedReceipt.getByLabel("Costo por unidad (Q)").fill("300");
  await serializedReceipt.getByLabel("Serie o IMEI de cada unidad").fill(
    "TEL-E2E-SN-001 | 511111111111111 | 611111111111111\nTEL-E2E-SN-002 | 522222222222222 | 622222222222222",
  );
  await serializedReceipt.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("status")).toContainText("Recepción confirmada");

  await page.getByRole("button", { name: "Caja", exact: true }).click();
  await page.getByRole("button", { name: "Abrir caja" }).click();
  const opener = page.getByRole("dialog", { name: "Abrir caja" });
  await opener.getByLabel("Fondo inicial (Q)").fill("100.00");
  await opener.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("heading", { name: "Caja abierta" })).toBeVisible();
  await page.getByRole("button", { name: "Agregar caja" }).click();
  const addRegister = page.getByRole("dialog", { name: "Agregar caja" });
  await addRegister.getByLabel("Nombre de la caja").fill("Caja mostrador 2");
  await addRegister.getByRole("button", { name: "Guardar" }).click();
  await page.getByRole("combobox", { name: "Caja", exact: true }).click();
  await page.getByRole("option", { name: /Caja mostrador 2/ }).click();
  await page.getByRole("button", { name: "Abrir caja" }).click();
  await opener.getByLabel("Fondo inicial (Q)").fill("30");
  await opener.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("heading", { name: "Caja abierta" })).toBeVisible();


  await page.getByRole("button", { name: "Punto de venta", exact: true }).click();
  await page.getByRole("combobox", { name: "Caja de venta" }).click();
  await page.getByRole("option", { name: /Caja mostrador 2/ }).click();
  await page.getByRole("button", { name: "Agregar Gasa de prueba" }).click();
  await page.getByLabel("Efectivo recibido (Q)").fill("30.00");
  await page.getByRole("button", { name: "Confirmar venta" }).click();
  const ticket = page.getByRole("dialog", { name: /Ticket interno/ });
  await expect(ticket.getByText(/FEL pendiente/)).toBeVisible();
  await expect(ticket.getByText(/Q.?20\.00/)).toBeVisible();
  const recipient = `comprobante-${id}@example.test`;
  await ticket.getByRole("button", { name: "Enviar comprobante por correo" }).click();
  const compose = page.getByRole("dialog", { name: "Enviar comprobante por correo" });
  await compose.getByLabel("Correo del cliente").fill(recipient);
  await compose.getByRole("button", { name: "Guardar" }).click();
  await expect(ticket.getByText("Aceptado por correo")).toBeVisible({ timeout: 10000 });
  await ticket.getByRole("button", { name: "Enviar comprobante por correo" }).click();
  await compose.getByLabel("Correo del cliente").fill(recipient);
  await compose.getByRole("button", { name: "Guardar" }).click();
  await expect(compose).toBeHidden();
  await expect(ticket.getByRole("list", { name: "Correos del comprobante" }).getByRole("listitem")).toHaveCount(1);
  const mailbox = await page.request.get(`http://127.0.0.1:8025/api/v1/search?query=${encodeURIComponent(`to:${recipient}`)}`);
  expect(mailbox.ok()).toBe(true);
  const { messages } = await mailbox.json();
  expect(messages).toHaveLength(1);
  expect(messages[0].Subject).toContain("Comprobante de venta");
  await ticket.getByRole("button", { name: "Cerrar ticket" }).click();

  await page.getByRole("button", { name: "Caja", exact: true }).click();
  await expect(page.locator(".fuel-quote")).toContainText(/Q.?100\.00/);
  await page.getByRole("combobox", { name: "Caja", exact: true }).click();
  await page.getByRole("option", { name: /Caja mostrador 2/ }).click();
  await expect(page.locator(".fuel-quote")).toContainText(/Q.?40\.00/);
  await page.getByRole("button", { name: "Cerrar caja" }).click();
  const closer = page.getByRole("dialog", { name: "Cerrar caja" });
  await closer.getByLabel("Efectivo contado (Q)").fill("40.00");
  await closer.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("heading", { name: "Caja cerrada" })).toBeVisible();
  await expect(page.getByText(/Diferencia Q.?0\.00/)).toBeVisible();

  await page.getByRole("button", { name: "Abrir caja" }).click();
  const serialCashOpener = page.getByRole("dialog", { name: "Abrir caja" });
  await serialCashOpener.getByLabel("Fondo inicial (Q)").fill("0");
  await serialCashOpener.getByRole("button", { name: "Guardar" }).click();
  await page.getByRole("button", { name: "Punto de venta", exact: true }).click();
  await page.getByRole("button", { name: "Elegir serie o IMEI de Teléfono serializado E2E" }).click();
  const serialPicker = page.getByRole("dialog", { name: "Elegir unidad · Teléfono serializado E2E" });
  await serialPicker.getByLabel("Buscar o escanear serie / IMEI").fill("511111111111111");
  await serialPicker.getByRole("button", { name: "Buscar" }).click();
  const firstSerial = serialPicker.getByText(/TEL-E2E-SN-001/);
  await expect(firstSerial).toBeVisible();
  await firstSerial.locator("xpath=ancestor::li").getByRole("button", { name: /Agregar/ }).click();
  await expect(page.getByText(/TEL-E2E-SN-001/).first()).toBeVisible();
  await page.getByLabel("Efectivo recibido (Q)").fill("500");
  await page.getByRole("button", { name: "Confirmar venta" }).click();
  const serialTicket = page.getByRole("dialog", { name: /Ticket interno/ });
  await expect(serialTicket).toContainText("TEL-E2E-SN-001");
  await serialTicket.getByRole("button", { name: "Cerrar ticket" }).click();
  if (process.env.OPERIA_SHOTS) {
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.screenshot({ path: `${process.env.OPERIA_SHOTS}/serialized-pos.png`, fullPage: true });
  }

  await page.getByRole("button", { name: "Catálogo", exact: true }).click();
  await page.getByRole("button", { name: "Nuevo producto" }).click();
  const fashionProductForm = page.getByRole("dialog", { name: "Nuevo producto" });
  await fashionProductForm.getByLabel("Nombre del producto").fill("Camiseta E2E");
  await fashionProductForm.getByLabel("SKU").fill("CAM-E2E-BASE");
  await fashionProductForm.getByLabel("Unidad base").fill("Unidad");
  await fashionProductForm.getByLabel("Precio por unidad (Q)").fill("0");
  await fashionProductForm.getByLabel("Stock mínimo").fill("0");
  await fashionProductForm.getByLabel("Controlar por lote y vencimiento").uncheck();
  await fashionProductForm.getByRole("button", { name: "Guardar" }).click();
  const fashionRow = page.getByRole("listitem").filter({ hasText: "Camiseta E2E" }).first();
  await fashionRow.getByRole("button", { name: "Agregar variante" }).click();
  const variantForm = page.getByRole("dialog", { name: "Agregar variante" });
  await variantForm.getByLabel("SKU de la variante").fill("CAM-E2E-AZ-M");
  await variantForm.getByLabel("Nombre visible").fill("Azul · M");
  await variantForm.getByLabel("Atributo").nth(0).fill("Color");
  await variantForm.getByLabel("Valor").nth(0).fill("Azul");
  await variantForm.getByLabel("Atributo").nth(1).fill("Talla");
  await variantForm.getByLabel("Valor").nth(1).fill("M");
  await variantForm.getByLabel("Precio de venta (Q)").fill("100");
  await variantForm.getByLabel("Costo referencial (Q)").fill("60");
  await variantForm.getByRole("button", { name: "Guardar" }).click();
  await page.getByRole("button", { name: "Compras", exact: true }).click();
  await page.getByRole("button", { name: "Recibir compra" }).click();
  const fashionReceipt = page.getByRole("dialog", { name: "Recibir compra" });
  await fashionReceipt.getByLabel("Proveedor").selectOption({ label: "Proveedor serializado de prueba" });
  await fashionReceipt.getByLabel("No. de documento").fill("CAM-E2E-REC-01");
  await fashionReceipt.getByLabel("Buscar por nombre o SKU").fill("CAM-E2E-BASE");
  await fashionReceipt.getByLabel("Producto del catálogo").selectOption({ label: "Camiseta E2E · CAM-E2E-BASE" });
  await fashionReceipt.getByLabel("Variante").selectOption({ label: "Azul · M · CAM-E2E-AZ-M" });
  await fashionReceipt.getByRole("spinbutton", { name: "Unidades recibidas" }).fill("5");
  await fashionReceipt.getByLabel("Costo por unidad (Q)").fill("60");
  await fashionReceipt.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("status")).toContainText("Recepción confirmada");
  await page.getByRole("button", { name: "Punto de venta", exact: true }).click();
  await page.getByRole("button", { name: "Agregar Azul · M de Camiseta E2E" }).click();
  await page.getByLabel("Efectivo recibido (Q)").fill("100");
  await page.getByRole("button", { name: "Confirmar venta" }).click();
  const variantTicket = page.getByRole("dialog", { name: /Ticket interno/ });
  await expect(variantTicket).toContainText("Camiseta E2E · Azul · M");
  await variantTicket.getByRole("button", { name: "Cerrar ticket" }).click();

  await page.getByRole("button", { name: "Reportes", exact: true }).click();
  await expect(page.getByText("Ventas netas", { exact: true })).toBeVisible();
  await expect(page.getByText("Unidades vendibles", { exact: true })).toBeVisible();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar Excel" }).click();
  const spreadsheet = await downloaded;
  expect(spreadsheet.suggestedFilename()).toBe("reporte-cuadrevo.xlsx");
  expect((await readFile(await spreadsheet.path())).subarray(0, 2).toString()).toBe("PK");
  const pdf = await page.pdf();
  expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
  await page.getByRole("button", { name: "CRM", exact: true }).click();
  await page.getByRole("button", { name: "Crear contacto", exact: true }).click();
  const contact = page.getByRole("dialog", { name: "Crear contacto" });
  await contact.getByLabel("Nombre del contacto").fill("Cliente del piloto");
  await contact.getByLabel("Correo (opcional)").fill(recipient);
  await contact.getByRole("button", { name: "Guardar" }).click();
  await page.getByRole("button", { name: "Crear oportunidad", exact: true }).click();
  const opportunity = page.getByRole("dialog", { name: "Crear oportunidad" });
  await opportunity.getByLabel("Asunto").fill("Compra de insumos");
  await opportunity.getByRole("button", { name: "Guardar" }).click();
  await page.getByRole("button", { name: "Cambiar etapa" }).click();
  const stage = page.getByRole("dialog", { name: "Cambiar etapa" });
  await stage.getByLabel("Etapa").selectOption("FOLLOW_UP");
  await stage.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText("Cliente del piloto · En seguimiento")).toBeVisible();

  const debtorName = "Cuenta de crédito de prueba";
  await page.getByRole("button", { name: "Cuentas por cobrar", exact: true }).click();
  await page.getByRole("button", { name: "Nuevo cliente", exact: true }).click();
  const debtorForm = page.getByRole("dialog", { name: "Nuevo cliente" });
  await debtorForm.getByLabel("Nombre").fill(debtorName);
  await debtorForm.getByLabel("Límite de crédito (Q)").fill("10");
  await debtorForm.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("row", { name: new RegExp(debtorName) })).toBeVisible();

  await page.getByRole("button", { name: "Punto de venta", exact: true }).click();
  await page.getByRole("button", { name: "Agregar Gasa de prueba" }).click();
  await page.getByLabel("Forma de pago").selectOption("credit");
  const customerChoice = page.locator(".credit-sale-fields select");
  const debtorOption = page.getByRole("option", { name: new RegExp(debtorName) });
  await expect(debtorOption).toBeAttached();
  const debtorId = await debtorOption.getAttribute("value");
  expect(debtorId).toBeTruthy();
  await customerChoice.selectOption(debtorId!);
  await page.getByRole("button", { name: "Confirmar venta" }).click();
  const creditTicket = page.getByRole("dialog", { name: /Ticket interno/ });
  await expect(creditTicket).toContainText(/Q.?10\.00/);
  await creditTicket.getByRole("button", { name: "Cerrar ticket" }).click();

  await page.getByRole("button", { name: "Cuentas por cobrar", exact: true }).click();
  const debtorRow = page.locator(".credit-table tbody tr").filter({ hasText: debtorName });
  await expect(debtorRow).toContainText(/Q.?10\.00/);
  await debtorRow.getByRole("button", { name: "Ver estado" }).click();
  const creditStatement = page.getByRole("dialog", { name: "Estado de cuenta" });
  await expect(creditStatement).toContainText(/Q.?10\.00/);
  await creditStatement.getByLabel("Abono (Q)").fill("4");
  await creditStatement.getByRole("button", { name: "Registrar abono", exact: true }).click();
  await expect(creditStatement.locator(".credit-statement-total")).toContainText(/Q.?6\.00/);
  await creditStatement.getByRole("button", { name: "Cerrar", exact: true }).click();
  if (process.env.OPERIA_SHOTS) {
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.screenshot({ path: `${process.env.OPERIA_SHOTS}/credit-desktop.png`, fullPage: true });
  }

  await page.getByRole("button", { name: "Gastos", exact: true }).click();
  await page.getByRole("button", { name: "Registrar gasto", exact: true }).click();
  const expenseForm = page.getByRole("dialog", { name: "Registrar gasto" });
  await expenseForm.getByLabel("Categoría").fill("Servicios");
  await expenseForm.getByLabel("Descripción").fill("Conexión de prueba");
  await expenseForm.getByLabel("Importe (Q)").fill("2");
  await expenseForm.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("region", { name: "Registro de gastos" })).toContainText("Conexión de prueba");
  if (process.env.OPERIA_SHOTS) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.screenshot({ path: `${process.env.OPERIA_SHOTS}/expenses-mobile.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "Analytics", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Ventas netas" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Alertas de operación" })).toBeVisible();
  if (process.env.OPERIA_ANALYTICS_SHOTS) {
    await page.screenshot({ path: `${process.env.OPERIA_ANALYTICS_SHOTS}/analytics-desktop.png`, fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `${process.env.OPERIA_ANALYTICS_SHOTS}/analytics-mobile.png` });
    await page.setViewportSize({ width: 1440, height: 900 });
  }
  await page.getByRole("button", { name: "Nuevo panel" }).click();
  await page.getByRole("textbox", { name: "Nombre", exact: true }).fill("Ventas de prueba");
  await page.getByRole("button", { name: "Agregar widget" }).click();
  await page.getByRole("button", { name: "Subir widget 2" }).click();
  await page.getByRole("button", { name: "Guardar panel" }).click();
  await expect(page.getByLabel("Panel").locator("option:checked")).toHaveText("Ventas de prueba");
  await page.getByRole("button", { name: "Ver programaciones" }).click();
  await expect(page.getByText("Todavía no hay programaciones.")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 800 });
  await page.getByRole("combobox", { name: "Módulo" }).click();
  await page.getByRole("option", { name: "Reportes", exact: true }).click();
  await expect(page.getByText("Abonos recibidos", { exact: true })).toBeVisible();
  await expect(page.getByText("Gastos registrados", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  expect(errors).toEqual([]);
});
