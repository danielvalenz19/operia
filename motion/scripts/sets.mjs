import { build } from 'esbuild';
import { chromium } from 'playwright';
import fs from 'node:fs';
const r = await build({
  entryPoints: ['src/sets.tsx'],
  bundle: true,
  jsx: 'automatic',
  write: false,
  define: { 'process.env.NODE_ENV': '"production"' },
});
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const p = await browser.newPage();
  p.on('pageerror', console.error);
  p.on('console', (m) => console.log(m.text().slice(0, 250)));
  await p.setContent('<canvas></canvas>');
  await p.addScriptTag({ content: r.outputFiles[0].text });
  await p.waitForFunction(() => window.stage !== undefined, null, { timeout: 12000 });
  for (const index of [0, 1, 2, 3, 4, 5, 6]) {
    await p.evaluate((i) => window.stage(i), index);
    await p.waitForFunction(() => !!window.pose, null, { timeout: 10000 });
    for (let f = 0; f < Number(process.env.STEPS || 32); f++) {
      const data = await p.evaluate((n) => window.pose(n), f / 31);
      fs.writeFileSync(
        'public/sets/' + index + '-' + f + '.png',
        Buffer.from(data.split(',')[1], 'base64'),
      );
    }
    console.log('set', index, Date.now());
  }
} finally {
  await browser.close();
}
