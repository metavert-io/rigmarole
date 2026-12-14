// usage: node tools/shot.mjs <url> <out.png> [waitMs] [evalJs] — screenshot a WebGPU page in headless Chromium (1600 x 900)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
if (process.argv.length < 4) { console.error('usage: node tools/shot.mjs <url> <out.png> [waitMs] [evalJs]'); process.exit(1); }
const [url, out, wait = '4000', js] = process.argv.slice(2);
const b = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +(process.env.W ?? 1600), height: +(process.env.H ?? 900) } });
p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('[' + m.type() + ']', m.text().slice(0, 400)); });
p.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 600)));
await p.goto(url); await p.waitForTimeout(+wait);
if (js) console.log('eval:', JSON.stringify(await p.evaluate(js)));
await p.screenshot({ path: out }); await b.close();
