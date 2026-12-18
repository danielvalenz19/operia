import { chromium } from 'playwright/test';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  const p = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    baseURL: 'http://localhost:3000',
  });
  p.setDefaultTimeout(8000);
  const button = (name) => p.getByRole('button', { name, exact: true });
  const company = async (name) => {
    await p.getByRole('combobox', { name: 'Empresa' }).click();
    await p.getByRole('option', { name, exact: true }).click();
  };
  const shot = async (key) => {
    await p.evaluate(() => document.fonts.ready);
    await p.mouse.move(1, 1);
    await p.waitForTimeout(280);
    await p.screenshot({ path: 'public/screens/' + key + '.png' });
  };
  await p.route('**/api/auth/get-session', async (r) => {
    await new Promise((resolve) => setTimeout(resolve, 750));
    await r.continue();
  });
  await p.goto('/');
  await p.locator('.sk-launch').waitFor();
  await p.getByLabel('Correo electrónico').fill('direccion.operia@example.test');
  await p.getByLabel('Contraseña').fill(process.env.DEMO_PASSWORD);
  await button('Ingresar').click();
  await button('Inicio').waitFor();
  await company('Estación Lucero Demo');
  await button('Gasolineras').click();
  await p
    .getByText(/Colibrí/)
    .first()
    .waitFor();
  await shot('fuel');
  await p.route('**/api/v1/**', async (r) => {
    await new Promise((resolve) => setTimeout(resolve, 400));
    await r.continue();
  });
  await company('Farmacia Brisa Demo');
  await button('Inventario').click();
  await p.locator('.sk-table').waitFor();
  await p.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(
    await p.locator('.sk-table>div').evaluate((e) => getComputedStyle(e, '::after').animationName),
    'none',
  );
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await p.getByText('BR-VENCIDO', { exact: false }).first().waitFor();
  await shot('stock');
  for (const [name, key] of [
    ['Inicio', 'home'],
    ['Punto de venta', 'pos'],
    ['Cuentas por cobrar', 'credit'],
    ['Caja', 'cash'],
    ['Analytics', 'analytics'],
  ]) {
    console.log(name);
    await button(name).click();
    if (name === 'Inicio' || name === 'Punto de venta') await p.locator('.skeleton').first().waitFor();
    await p.waitForTimeout(1050);
    await p.locator('.skeleton').first().waitFor({ state: 'hidden' });
    await shot(key);
  }
  await button('Cerrar sesión').click();
  await button('Ingresar').waitFor();
  console.log('capturas y cargas verificadas');
} finally {
  await browser.close();
}
