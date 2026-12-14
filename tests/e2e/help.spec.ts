import { expect, test } from "@playwright/test";

test.use({ baseURL: process.env.HELP_ORIGIN ?? "http://localhost:3000" });

test("busca texto sin tildes, abre un artículo por teclado y amplía una captura", async ({ page }) => {
  await page.goto("/ayuda");
  await expect(page.getByRole("heading", { name: "¿En qué te podemos ayudar?" })).toBeVisible();
  const search = page.getByRole("searchbox", { name: "Buscar en la ayuda" }).filter({ visible: true });
  await search.fill("galon");
  const result = page.getByRole("link", { name: /Cambiá el precio por galón/ }).filter({ visible: true });
  await expect(result).toBeVisible();
  await search.press("ArrowDown");
  await expect(result).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Cambiá el precio por galón", exact: true })).toBeVisible();
  const index = page.getByRole("navigation", { name: "En este artículo" });
  await index.getByRole("link", { name: "Diccionario de campos" }).click();
  await expect(page).toHaveURL(/#campos$/);
  await expect(page.getByRole("table")).toContainText("Vigente desde");
  await page.getByRole("button", { name: /Ampliar captura/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("navigation", { name: "Continuar en el tema" })).toBeVisible();
});

test("ofrece manuales navegables y descargas PDF reales", async ({ page, request }) => {
  await page.goto("/ayuda/manuales");
  const links = page.getByRole("link", { name: /^Descargar PDF de / });
  await expect(links).toHaveCount(18);
  for (const url of await links.evaluateAll((nodes) => nodes.map((node) => (node as HTMLAnchorElement).href))) {
    const response = await request.get(url);
    expect(response.ok(), url).toBe(true);
    expect((await response.body()).subarray(0, 5).toString(), url).toBe("%PDF-");
  }
  await page.getByRole("link", { name: "Manual para farmacias", exact: true }).click();
  const index = page.getByRole("navigation", { name: "Índice del manual" });
  await index.getByRole("link", { name: "Manual para farmacias" }).click();
  await expect(page).toHaveURL(/#manual-farmacia$/);
});

test("mantiene la ayuda y los diccionarios navegables a 320 px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/ayuda");
  await expect(page.getByRole("heading", { name: "Explorá la documentación" })).toBeVisible();
  await page.getByText("Productos e inventario", { exact: true }).click();
  await page.getByRole("link", { name: "Registrá una entrada de lote", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Registrá una entrada de lote", exact: true })).toBeVisible();
  await expect(page.getByText("En este artículo", { exact: true }).filter({ visible: true })).toBeVisible();
  const widths = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  expect(widths[0]).toBeLessThanOrEqual(widths[1]);
});
