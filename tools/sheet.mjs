// usage: node tools/sheet.mjs <url> <outdir> [count] — screenshots through the directed film (playback time), then a contact sheet
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [url, out, count = '24'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 400)));
await p.goto(url);
await p.waitForFunction(() => window.__demo?.ready, null, { timeout: 120000 });
await p.waitForTimeout(1500);
const real = await p.evaluate(() => window.__director.realDuration);
const files = [];
for (let i = 0; i < +count; i++) {
  const r = 0.6 + (real - 0.8) * i / (+count - 1);
  await p.evaluate(r => { const d = window.__director; window.__demo.seek(d.simAt(r)); }, r);
  await p.waitForTimeout(1300);
  const st = await p.evaluate(() => [window.__demo.t, window.__demo.stage]);
  const f = `${out}/f${String(i).padStart(2, '0')}.png`; await p.screenshot({ path: f }); files.push(f);
  console.log(i, r.toFixed(1), st[0].toFixed(2), st[1]);
}
await b.close();
execFileSync('montage', [...files, '-tile', '4x', '-geometry', '480x270+4+4', '-background', '#111', `${out}/sheet.jpg`]);
console.log(`${out}/sheet.jpg`);
