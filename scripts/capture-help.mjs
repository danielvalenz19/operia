import { mkdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { chromium, expect } from "@playwright/test";

const origin = process.env.HELP_ORIGIN ?? "http://localhost:3000";
const local = new URL(origin);
if (!["localhost", "127.0.0.1", "[::1]"].includes(local.hostname)) {
  throw new Error("Usá una instancia local con una base de datos de demostración.");
}
const output = new URL("../apps/web/public/ayuda/capturas/", import.meta.url);
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1320, height: 940 }, deviceScaleFactor: 1.35 });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const heading = (name) => page.getByRole("heading", { name, exact: true }).first();
  async function capture(id, target, marker) {
    await expect(target).toBeVisible();
    await target.scrollIntoViewIfNeeded();
    if (marker) {
      await target.evaluate((element, number) => {
        const rect = element.getBoundingClientRect();
        const pin = document.createElement("span");
        pin.dataset.helpPin = "true";
        pin.textContent = number;
        Object.assign(pin.style, { position: "fixed", left: Math.max(4, rect.left - 18) + "px", top: Math.max(4, rect.top - 12) + "px", zIndex: 5000, background: "#B63D0D", color: "#fff", border: "2px solid #fff", borderRadius: "50%", width: "30px", height: "30px", display: "grid", placeItems: "center", fontWeight: "bold" });
        (element.closest("dialog[open]") ?? document.body).append(pin);
      }, marker);
    }
    const options = { path: new URL(id + ".jpg", output).pathname, type: "jpeg", quality: 85, animations: "disabled" };
    const modal = page.getByRole("dialog").filter({ visible: true });
    if (marker && await modal.count() === 1) await modal.screenshot(options);
    else await page.screenshot(options);
    await page.locator("[data-help-pin]").evaluateAll((pins) => pins.forEach((pin) => pin.remove()));
  }
  async function module(name, id) {
    const item = page.getByRole("navigation", { name: "Operación" }).getByRole("button", { name, exact: true });
    await item.click();
    await expect(item).toHaveAttribute("aria-current", "page");
    const title = page.locator("main#contenido h1").first();
    await expect(title).toBeVisible();
    if (id) await capture(id, title);
  }
  async function dialog(name, id) {
    await button(name).first().click();
    const window = page.getByRole("dialog", { name, exact: true });
    if (id) await capture(id, window.getByRole("heading").first(), "1");
    return window;
  }

  await page.goto(origin + "/recuperar");
  await capture("recuperar", heading("Recuperar contraseña"));
  await page.goto(origin);
  await capture("acceso", heading("Ingresá a Cuadrevo"));
  await button("Creá una cuenta").click();
  await page.getByRole("textbox", { name: "Nombre", exact: true }).fill("Andrea Demostración");
  await page.getByLabel("Correo electrónico").fill("manual-" + randomUUID().slice(0, 8) + "@example.test");
  await page.getByLabel("Contraseña").fill(randomUUID() + "!demo");
  await button("Crear cuenta").click();
  await capture("empresa", heading("Creá tu empresa"));
  await page.getByLabel("Nombre comercial").fill("Farmacia Brisa · Demostración");
  await page.getByLabel("Identificador del espacio").fill("manual-" + randomUUID().slice(0, 8));
  await button("Crear empresa").click();
  await module("Inventario");
  await capture("inventario-vacio", heading("Lotes y vencimientos"));
  const receipt = await dialog("Registrar entrada", "entrada");
  await receipt.getByLabel("Producto", { exact: true }).fill("Gasa de práctica");
  await receipt.getByLabel("SKU").fill("GASA-DEMO");
  await receipt.getByLabel("Código de lote").fill("F-DEMO-01");
  await receipt.getByLabel("Vencimiento").fill("2090-01-01");
  await receipt.getByLabel("Unidades").fill("12");
  await receipt.getByRole("button", { name: "Guardar entrada" }).click();
  await capture("inventario", page.getByText("F-DEMO-01", { exact: true }).first());
  await module("Catálogo", "catalogo");
  await dialog("Nuevo producto", "producto");
  await page.keyboard.press("Escape");
  const importForm = await dialog("Importar catálogo", "importacion");
  await importForm.getByLabel("Archivo de catálogo").setInputFiles({
    name: "catalogo-demo.csv", mimeType: "text/csv",
    buffer: Buffer.from("SKU,Nombre,Precio (Q),Stock inicial,Lote inicial,Vencimiento inicial,Costo inicial (Q)\nVENDA-DEMO,Venda de práctica,12.00,12,V-DEMO-01,2090-01-01,3.00"),
  });
  await importForm.getByRole("button", { name: "Ver vista previa" }).click();
  await expect(importForm.getByRole("status")).toContainText("1 filas válidas");
  await importForm.getByRole("button", { name: "Confirmar importación" }).click();
  await expect(importForm).toBeHidden();
  await module("Compras", "compras");
  const supplier = await dialog("Agregar proveedor");
  await supplier.getByLabel("Nombre del proveedor").fill("Suministros Horizonte · Demo");
  await supplier.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("region", { name: "Directorio de proveedores" }).getByText("Suministros Horizonte · Demo", { exact: true })).toBeVisible();
  await dialog("Recibir compra", "recepcion");
  await page.keyboard.press("Escape");
  await module("Caja", "caja");
  const opening = await dialog("Abrir caja", "abrir-caja");
  await opening.getByLabel("Fondo inicial (Q)").fill("100");
  await opening.getByRole("button", { name: "Guardar" }).click();
  await capture("caja-abierta", heading("Caja abierta"));
  await dialog("Cerrar caja", "cerrar-caja");
  await page.keyboard.press("Escape");
  await module("Punto de venta");
  await button("Agregar Venda de práctica").click();
  await page.getByLabel("Forma de pago").selectOption("split");
  await page.getByRole("button", { name: "Confirmar venta" }).click();
  await capture("error-pago-pos", page.getByText("Los pagos y el saldo al crédito deben sumar el total de la venta.", { exact: true }), "1");
  await page.getByLabel("Forma de pago").selectOption("cash");
  await page.getByLabel("Efectivo recibido (Q)").fill("20");
  await capture("carrito-pos", heading("Carrito"));
  await page.getByRole("button", { name: "Confirmar venta" }).click();
  const ticket = page.getByRole("dialog", { name: /Ticket interno/ });
  await capture("ticket-pos", ticket.getByRole("heading").first(), "1");
  await ticket.getByRole("button", { name: "Cerrar ticket" }).click();
  for (const [name, id] of [
    ["Kardex", "kardex"], ["Punto de venta", "pos"], ["Cuentas por cobrar", "cartera"], ["Gastos", "gastos"],
    ["Inicio", "inicio"], ["Reportes", "reportes"], ["Analytics", "analytics"], ["Actividad", "actividad"],
    ["Configuración", "configuracion"], ["Preparar empresa", "onboarding"], ["Suscripción", "suscripcion"], ["Soporte", "soporte"],
    ["CRM", "crm"], ["Cotizaciones", "cotizaciones"], ["Facturación FEL", "fel"], ["WhatsApp", "whatsapp"], ["ARM", "arm"],
  ]) await module(name, id);
  await module("Configuración");
  const gas = await dialog("Habilitar Gasolineras");
  await gas.getByRole("button", { name: "Guardar" }).click();
  await module("Gasolineras", "gasolineras");
  const activation = await dialog("Activar Gasolineras", "activar-fuel");
  await activation.getByRole("button", { name: "Guardar" }).click();
  await capture("fuel", heading("Precios vigentes"));
  const price = await dialog("Cambiar precio", "precio-fuel");
  await price.getByLabel("Precio por galón (Q)").fill("30");
  await price.getByRole("button", { name: "Guardar" }).click();
  await expect(price).toBeHidden();
  await dialog("Registrar despacho", "despacho-fuel");
  await page.keyboard.press("Escape");
  const physical = page.getByRole("region", { name: "Conciliación física" });
  await physical.getByRole("button", { name: "Cerrar Regular", exact: true }).click();
  const closing = page.getByRole("dialog", { name: "Cerrar Regular" });
  await capture("conciliacion-fuel", closing.getByRole("heading").first(), "1");
  console.log("Capturas generadas en", output.pathname);
} finally {
  await browser.close();
}
