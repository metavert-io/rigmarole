// usage: node tools/flicker.mjs <url> <outdir> [steps] — looks for flicker (z-fighting) on the walls: the free camera is moved
// a millimetre at a time toward each thing hung on the walls, and its picture compared frame to frame. A smooth surface
// changes a little; two surfaces fighting over the same depth swap pixels wholesale. Prints each target's worst
// frame-to-frame change (mean absolute difference, 0-255) and exits 1 if any is over the limit (8).
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [url, out, stepsArg = '12'] = process.argv.slice(2), steps = +stepsArg, LIMIT = 8;
mkdirSync(out, { recursive: true });
// what hangs on the walls: [name, a point on it, where the camera looks from (relative)]
const TARGETS = [
  ['drawing', [0.95, 1.78, -0.45], [-0.35, -0.1, 1.1]],
  ['gearboard', [0.55, 1.47, -0.43], [0.2, -0.05, 0.9]],
  ['window', [0.0, 1.5, -0.45], [0.3, -0.2, 1.6]],
  ['shelf', [-0.55, 1.95, -0.4], [0.3, -0.3, 1.2]],
];
const b = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } });
await p.goto(url.includes('?') ? `${url}&shot&t=26&cam=0,1.5,1.5,0,1.4,0` : `${url}?shot&t=26&cam=0,1.5,1.5,0,1.4,0`);
await p.waitForFunction(() => window.__demo?.ready, null, { timeout: 120000 });
await p.waitForTimeout(1500);
let bad = 0;
for (const [name, at, off] of TARGETS) {
  const shots = [];
  for (let k = 0; k < steps; k++) {
    await p.evaluate(([at, off, k]) => {
      const c = window.__camera, o = window.__controls, d = 1 - k * 0.001;   // a millimetre closer each step
      c.position.set(at[0] + off[0] * d, at[1] + off[1] * d, at[2] + off[2] * d); o.target.set(at[0], at[1], at[2]); o.enableDamping = false; o.update();
    }, [at, off, k]);
    await p.waitForTimeout(150);
    const f = `${out}/${name}-${String(k).padStart(2, '0')}.png`;
    await p.screenshot({ path: f, clip: { x: 330, y: 170, width: 300, height: 200 } });
    shots.push(f);
  }
  let worst = 0;
  for (let k = 1; k < shots.length; k++) {
    // (magick prints the metric on stderr: "raw (normalized)")
    const r = spawnSync('magick', ['compare', '-metric', 'MAE', shots[k - 1], shots[k], 'null:'], { encoding: 'utf8' });
    const m = /\(([0-9.e-]+)\)/.exec(r.stderr ?? ''); worst = Math.max(worst, m ? +m[1] * 255 : 0);
  }
  const v = worst;
  console.log(`${name.padEnd(10)} worst frame-to-frame change ${v.toFixed(2)}${v > LIMIT ? '  FLICKERS' : ''}`);
  if (v > LIMIT) bad++;
}
await b.close();
writeFileSync(`${out}/result.txt`, bad ? 'flicker\n' : 'ok\n');
process.exit(bad ? 1 : 0);
