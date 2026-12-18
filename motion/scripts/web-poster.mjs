// Composición estática de la portada comercial. Reutiliza las capas de la película.
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
const png = name => 'data:image/png;base64,' + readFileSync('public/' + name + '.png', 'base64');

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page.setContent(`<!DOCTYPE html>
    <style>
      body { min-height:100vh; margin:0; background:linear-gradient(155deg,#ffdec0 0%,#ffc398 55%,#ff9e65 100%); }
      img { position:absolute; }
      .dashboard { left:214px; top:74px; width:1172px; border-radius:24px;
        box-shadow:0 46px 82px -23px #65280463; }
      .model { filter:drop-shadow(0 32px 19px #702f0e40); }
      .pharmacy { width:530px; bottom:8px; left:8px; }
      .shop { width:482px; bottom:49px; right:8px; }
    </style>
    <img class="dashboard" src="${png('screens/home')}">
    <img class="model pharmacy" src="${png('sets/0-10')}">
    <img class="model shop" src="${png('sets/4-3')}">`);
  await page.evaluate(() => Promise.all([...document.images].map((image) => image.decode())));
  const cdp = await page.context().newCDPSession(page);
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'webp', quality: 91 });
  writeFileSync('../apps/web/public/demo/cuadrevo-portada.webp', Buffer.from(data, 'base64'));
} finally {
  await browser.close();
}
