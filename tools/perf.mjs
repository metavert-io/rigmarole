// usage: node tools/perf.mjs <url> [seconds] — frame rate with vsync off (uncapped), over the directed film from its start
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [url, secs = '40'] = process.argv.slice(2);
const b = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const p = await b.newPage({ viewport: { width: +(process.env.W ?? 1600), height: +(process.env.H ?? 900) }, deviceScaleFactor: +(process.env.DPR ?? 2) });
await p.goto(url);
await p.waitForFunction(() => window.__demo?.ready, null, { timeout: 120000 });
await p.evaluate(() => window.__demo.play());
const samples = [];
for (let i = 0; i < +secs; i++) { await p.waitForTimeout(1000); samples.push(await p.evaluate(() => [window.__demo.fps, window.__demo.scale, window.__demo.stage])); }
await b.close();
const f = samples.map(s => s[0]).sort((a, b) => a - b);
console.log('fps median', f[Math.floor(f.length / 2)], 'min', f[0], 'max', f.at(-1), 'scale min', Math.min(...samples.map(s => s[1])));
console.log(samples.map(s => `${s[2]}:${s[0]}`).join(' '));
