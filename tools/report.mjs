// Print the machine run's report: each stage's times, the events around them, the measures. node tools/report.mjs [events]
import { readFileSync } from 'node:fs';
const m = JSON.parse(readFileSync(new URL('../web/public/data/run/machine.json', import.meta.url)));
const r = m.report;
console.log(`run: ${r.seconds}s, ${r.bodies} bodies, ${r.parts} parts, ${r.hits} hits, ${r.ms} ms; sequence`, r.sequence);
for (const s of m.stages) console.log(`${s.ok ? 'ok ' : 'XX '} ${s.name.padEnd(12)} t ${String(s.t).padStart(8)} done ${String(s.done).padStart(8)} ${s.inWindow ? '' : 'OUT OF WINDOW ' + JSON.stringify(s.window)}`);
console.log('measures', JSON.stringify(r.measures));
if (process.argv[2] === 'events') for (const e of m.events) console.log(JSON.stringify(e));
if (process.argv[2] === 'hits') for (const h of m.hits) console.log(h.t, h.a, h.b, h.J, h.speed);
