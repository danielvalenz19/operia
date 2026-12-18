import { copyFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

mkdirSync('out', { recursive: true });
copyFileSync('reproductor.html', 'out/Cuadrevo.html');
copyFileSync('public/brand/logos/cuadrevo-principal.svg', 'out/cuadrevo-principal.svg');
for (const name of ['OFL.txt', 'Poppins-Regular.ttf', 'Poppins-SemiBold.ttf']) {
  copyFileSync('public/brand/fonts/' + name, 'out/' + name);
}
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(pathToFileURL(resolve('out/Cuadrevo.html')).href);
  await page.evaluate(() => document.fonts.ready);
  assert.ok(await page.locator('img').evaluate(el => el.naturalWidth > 0));
  await page.locator('video').evaluate(el => { el.muted = true; });
  for (const [width, height] of [[1366, 890], [360, 740]]) {
    await page.setViewportSize({ width, height });
    for (const button of await page.getByRole('button').all()) {
      const id = await button.getAttribute('data-id');
      await button.click();
      await page.waitForFunction(() => {
        const player = document.querySelector('video');
        return player.readyState >= 2 && player.currentTime > 0;
      }, null, { timeout: 8000 });
      assert.equal(await page.locator('a').getAttribute('href'), 'Cuadrevo-' + id + '.mp4');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      assert.equal(await page.locator('video').evaluate(el => el.videoWidth), id === 'Reels-30s' ? 1080 : 1920);
      await page.locator('video').evaluate(el => el.pause());
      console.log(width, id, 'OK');
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
