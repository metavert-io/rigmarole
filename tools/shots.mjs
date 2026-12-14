// usage: node tools/shots.mjs <url> <outdir> <t1,t2,...> [wait ms per shot] — screenshots at run times (sim seconds), one load
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [url, out, times, wait = '1800'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +(process.env.W ?? 1600), height: +(process.env.H ?? 900) } });
p.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 600)));
p.on('console', m => { if (m.type() === 'error') console.log('[error]', m.text().slice(0, 300)); });
await p.goto(url);
await p.waitForFunction(() => window.__demo?.ready, null, { timeout: 120000 });
await p.waitForTimeout(1500);
for (const t of times.split(',').map(Number)) {
  await p.evaluate(t => window.__demo.seek(t), t);
  await p.waitForTimeout(+wait);
  const st = await p.evaluate(() => ({ t: window.__demo.t, stage: window.__demo.stage, fps: window.__demo.fps }));
  await p.screenshot({ path: `${out}/t${String(t).padStart(5, '0')}.png` });
  console.log(t, JSON.stringify(st));
}
await b.close();
