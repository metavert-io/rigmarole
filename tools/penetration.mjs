// usage: node tools/penetration.mjs [--json] — what the run's interpenetration audit found. Daedala's machine op audits every
// run at edition 2 (this project's): over every frame and halfway between, every part against every other (their colliders,
// made from what each part draws), the cloth and the ropes against the parts, and the water's and sand's particles inside
// any part; pairs made to touch are declared in scenes/layout.ts (joined), with why. The audit is one of the scene's checks
// (`npm test` fails past 3 mm); this prints its findings from the baked run (web/public/data/run/machine.json).
import { readFileSync } from 'node:fs';
const M = JSON.parse(readFileSync(new URL('../web/public/data/run/machine.json', import.meta.url)));
const P = M.report?.penetration;
if (!P) { console.log('no audit in this run (an edition 1 bake?)'); process.exit(1); }
if (process.argv.includes('--json')) { console.log(JSON.stringify(P)); process.exit(P.ok ? 0 : 1); }
const mm = d => (d * 1000).toFixed(1).padStart(6) + ' mm';
console.log(`${P.poses} poses (every frame and halfway between), limit ${P.limit * 1000} mm (a strike may dent ${P.impact[0] * 1000} mm for ${P.impact[1]} frames); audit took ${(P.ms / 1000).toFixed(1)} s`);
for (const [what, rows] of [['parts', P.parts], ['cloth', P.cloth], ['ropes', P.ropes]]) for (const r of rows) console.log(`  ${r.fails ? 'FAIL' : 'ok  '} ${what.padEnd(6)} ${r.pair.padEnd(34)} ${mm(r.depth)} at ${r.at.toFixed(3)} s (${r.from.toFixed(3)} to ${r.to.toFixed(3)} s)${r.point ? `, at [${r.point.map(v => v.toFixed(3)).join(', ')}]` : ''}`);
for (const r of P.particles ?? []) console.log(`  ${r.fails ? 'FAIL' : 'ok  '} ${r.region.padEnd(6)} particles in ${r.body.padEnd(22)} ${mm(r.depth)} at ${r.at.toFixed(3)} s (${r.deeper} deeper than the limit, ${r.inside} inside at all)`);
console.log(`joined by design: ${P.joined.join(', ')}`);
console.log(P.ok ? 'nothing passes through anything' : `${P.failing} finding(s) past the limit`);
process.exit(P.ok ? 0 : 1);
