import { bundle } from '@remotion/bundler';
import { openBrowser, getCompositions, renderMedia, renderStill } from '@remotion/renderer';
import { execFileSync } from 'node:child_process';
import { mkdirSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';

const serveUrl = await bundle({ entryPoint: resolve('src/index.tsx'), publicDir: resolve('public') });
const browserExecutable = process.env.CHROME_PATH || null;
const browser = await openBrowser('chrome', { browserExecutable });
const options = { serveUrl, browserExecutable, puppeteerInstance: browser, timeoutInMilliseconds: 90000 };
const ids = process.argv.slice(2);
const name = {
  Film: 'Cuadrevo-70s',
  Comercial: 'Cuadrevo-30s',
  Vertical: 'Cuadrevo-Reels-30s',
  Corto: 'Cuadrevo-15s',
  Logo: 'Cuadrevo-Logo',
};
mkdirSync('out/qa', { recursive: true });
const ff = (...args) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
try {
  const comps = await getCompositions(serveUrl, { browserExecutable, puppeteerInstance: browser });
  for (const composition of comps) {
    const { id, durationInFrames } = composition;
    if (ids.length && !ids.includes(id)) continue;
    if (process.env.STILLS) {
      for (const sec of process.env.STILLS.split(',')) {
        await renderStill({
          ...options,
          composition,
          frame: Math.min(durationInFrames - 1, Math.round(+sec * 30)),
          output: 'out/qa/' + id + '-' + sec + '.png',
          imageFormat: 'png',
          scale: 0.5,
        });
        console.log('frame', id, sec);
      }
      continue;
    }
    const seconds = durationInFrames / 30,
      raw = id === 'Film' ? 'out/Cuadrevo-Web-70s.mp4' : 'out/' + id + '-base.mp4';
    let last = -1;
    await renderMedia({
      ...options,
      composition,
      outputLocation: raw,
      codec: 'h264',
      crf: 16,
      x264Preset: 'veryfast',
      muted: true,
      concurrency: Number(process.env.WORKERS || 4),
      imageFormat: 'jpeg',
      jpegQuality: 97,
      onProgress: ({ renderedFrames }) => {
        const p = Math.floor(renderedFrames / 90);
        if (p !== last) {
          console.log(id, renderedFrames, durationInFrames, new Date().toISOString());
          last = p;
        }
      },
    });
    ff(
      '-i',
      raw,
      '-i',
      'public/score-' + seconds + '.wav',
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-b:a',
      '256k',
      '-ar',
      '48000',
      '-t',
      String(seconds),
      '-movflags',
      '+faststart',
      'out/' + name[id] + '.mp4',
    );
    if (id !== 'Film') unlinkSync(raw);
  }
} finally {
  await browser.close({ silent: true });
}
