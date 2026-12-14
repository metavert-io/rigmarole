// What the machine's parts look like, as pieces Daedala's machine op both draws and collides with (edition 2: a body's
// `draw`; see daedala/solvers/machine-drawn). Outlines and profiles in metres, in each part's own frame.

const r5 = (v: number) => Math.round(v * 1e5) / 1e5;
const qmul = (a: number[], b: number[]) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
// a quaternion from three.js's Euler angles in XYZ order (radians)
export const xyz = (x: number, y: number, z: number) => qmul(qmul([Math.sin(x / 2), 0, 0, Math.cos(x / 2)], [0, Math.sin(y / 2), 0, Math.cos(y / 2)]), [0, 0, Math.sin(z / 2), Math.cos(z / 2)]).map(r5);

// a spur gear's outline (teeth round its pitch radius r) and, for a big one, the windows between its spokes
export function gearOutline(r: number, teeth: number, bore = 0.004) {
  const m = (2 * r) / teeth, ro = r + m * 0.9, ri = r - m * 1.1, outline: number[][] = [];
  for (let k = 0; k < teeth; k++) {
    const a0 = (k / teeth) * Math.PI * 2, w = Math.PI * 2 / teeth;
    for (const [rr, a] of [[ri, a0], [ri, a0 + w * 0.12], [ro, a0 + w * 0.28], [ro, a0 + w * 0.5], [ri, a0 + w * 0.66]]) outline.push([r5(Math.cos(a) * rr), r5(Math.sin(a) * rr)]);
  }
  const holes: number[][][] = [];
  if (r > 0.03) {
    const rin = ri - m * 1.6, rhub = (bore + 0.006) * 1.3;
    for (let k = 0; k < 5; k++) {
      const a0 = (k / 5) * Math.PI * 2 + 0.16, a1 = ((k + 1) / 5) * Math.PI * 2 - 0.16, h: number[][] = [[Math.cos(a0) * rhub, Math.sin(a0) * rhub]];
      for (let s = 0; s <= 8; s++) { const a = a0 + 0.05 + (a1 - a0 - 0.1) * s / 8; h.push([Math.cos(a) * rin, Math.sin(a) * rin]); }
      h.push([Math.cos(a1) * rhub, Math.sin(a1) * rhub]);
      holes.push(h.map(p => p.map(r5)).reverse());
    }
  }
  const bh: number[][] = []; for (let s = 0; s < 16; s++) { const a = -s / 16 * Math.PI * 2; bh.push([r5(Math.cos(a) * bore), r5(Math.sin(a) * bore)]); }
  holes.push(bh);
  return { outline, holes, tip: ro };
}

// a toy boat's hull seen from above: square stern, a bow drawn to a point (two quadratic curves)
export function boatOutline(l: number, w: number) {
  const q = (p0: number[], c: number[], p1: number[], n = 8) => Array.from({ length: n }, (_, i) => { const t = (i + 1) / n; return [(1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0], (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1]]; });
  const pts = [[-l / 2, -w / 2], [l * 0.2, -w / 2], ...q([l * 0.2, -w / 2], [l / 2, -w * 0.35], [l / 2 + 0.006, 0]), ...q([l / 2 + 0.006, 0], [l / 2, w * 0.35], [l * 0.2, w / 2]), [-l / 2, w / 2]];
  return pts.map(p => p.map(r5));
}

// a cast weight turned on a lathe: a flat foot, straight sides, a chamfered top to a boss
export const weightProfile = (r: number, hh: number) => [[0, -hh], [r * 0.92, -hh], [r, -hh + 0.002], [r, hh - 0.003], [r * 0.9, hh], [0.005, hh + 0.002], [0, hh + 0.002]].map(p => p.map(r5));
// a candlestick's turned brass: a dished foot, a stem, a drip pan
export const candlestickProfile = (holder: number) => [[0, 0], [0.032, 0], [0.033, 0.004], [0.026, 0.008], [0.012, 0.012], [0.008, 0.02], [0.0075, holder - 0.02], [0.011, holder - 0.016], [0.0125, holder - 0.004], [0.013, holder], [0.0095, holder], [0, holder]].map(p => p.map(r5));
export const candleProfile = (r: number, h: number) => [[0, 0], [r, 0], [r, h - 0.006], [r * 0.8, h - 0.002], [0.0012, h], [0, h]].map(p => p.map(r5));
// a handbell's bronze, mouth down
export const bellProfile = [[0.0, 0.022], [0.008, 0.022], [0.012, 0.018], [0.016, 0.006], [0.02, -0.01], [0.026, -0.02], [0.027, -0.022], [0.024, -0.021], [0.017, -0.008], [0.012, 0.012], [0.0, 0.016]];
