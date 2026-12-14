// The bake: one run of the machine (scenes/machine.ts) with its water and sand, written to web/public/data/run: every part's
// track, the cloth and ropes, the hits, stages and events (machine.json), and the water's and sand's particle caches.
// node --import ./tools/register.mjs bake.mjs
import { loadGraph, cook, recordOutput } from 'daedala';
import { statSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
const t0 = Date.now();
const G = await loadGraph(new URL('./scenes/machine.ts', import.meta.url).pathname);
const r = await cook(G, { targets: ['run'], force: process.argv.includes('--force'), log: m => { if (process.argv.includes('-v')) console.log(m); } });
const d = r.values.get('run')?.detail?.machine;
const size = dir => readdirSync(dir, { withFileTypes: true }).reduce((a, e) => a + (e.isDirectory() ? size(join(dir, e.name)) : statSync(join(dir, e.name)).size), 0);
const out = new URL('./web/public/data/run', import.meta.url).pathname;
recordOutput(join(out, 'machine.json'), { graph: G, nodes: ['run'] });
console.log(`baked in ${((Date.now() - t0) / 1000).toFixed(1)} s; ${(size(out) / 1e6).toFixed(1)} MB in web/public/data/run`);
if (d) console.log(`stages ${d.sequence.ok}/${d.sequence.stages} ok, ordered ${d.sequence.ordered}; the machine ran ${d.seconds} s`);
