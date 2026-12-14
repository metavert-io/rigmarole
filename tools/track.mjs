// Print parts' tracks from the baked run: node tools/track.mjs <t0> <t1> <step> part [part...]
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { daedalaFile } from './daedala-dir.mjs';
const { tracksFrom } = await import(pathToFileURL(daedalaFile('daedala/tracks')).href);
const { gunzipSync } = await import('node:zlib');
const dir = new URL('../web/public/data/run/tracks/', import.meta.url);
const M = JSON.parse(readFileSync(new URL('tracks.json', dir)));
const T = tracksFrom(M, new Uint8Array(gunzipSync(readFileSync(new URL('tracks.bin', dir)))));
const [t0, t1, st, ...names] = process.argv.slice(2);
for (let t = +t0; t <= +t1 + 1e-9; t += +st) console.log(t.toFixed(3), names.map(n => { const o = T.pose(n, t); return `${n} ${o.p.map(v => v.toFixed(4)).join(',')} q ${o.q.map(v => v.toFixed(3)).join(',')}`; }).join(' | '));
