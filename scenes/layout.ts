// The machine's layout: every body, joint, rope and rule of the contraption on the attic bench, built as plain data for
// Daedala's machine op (scenes/machine.ts) and read by the page for the props. Units are metres, kilograms, seconds; y is
// up, x runs along the bench (left to right as you face it), z toward you. The bench top is at y = BENCH_Y.
//
// The run goes left to right along the front of the bench, then right to left along the back under the window.

export const BENCH_Y = 0.9;
export const BENCH = { x: [-1.38, 1.38], z: [-0.43, 0.42], top: BENCH_Y, thick: 0.06 };
export const WALL_Z = -0.45;
export const WINDOW = { x: [-0.42, 0.42], y: [1.1, 1.9], z: WALL_Z };
export const BALL_R = 0.008;
// the low sun's direction (travelling): in through the window behind the bench, down and toward you
export const SUN_DIR = (() => { const v = [0.2, -0.36, 0.91], l = Math.hypot(...v); return v.map(x => x / l); })();

import { xyz, gearOutline, boatOutline, weightProfile, candlestickProfile, candleProfile, bellProfile } from './drawn.ts';

type V3 = [number, number, number];
const DEG = Math.PI / 180;
const r5 = (v: number) => Math.round(v * 1e5) / 1e5;
const vnormL = (a: number[]) => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };
const v5 = (a: number[]): V3 => [r5(a[0]), r5(a[1]), r5(a[2])];

// ------------------------------------------------------------------ shape helpers
// a quaternion from three.js's Euler angles in XYZ order (radians), and a vector turned by a quaternion
const qx3 = (a: number) => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)], qy3 = (a: number) => [0, Math.sin(a / 2), 0, Math.cos(a / 2)], qz3 = (a: number) => [0, 0, Math.sin(a / 2), Math.cos(a / 2)];
export const eulerXYZ = (x: number, y: number, z: number) => qmulL(qmulL(qx3(x), qy3(y)), qz3(z)).map(r5);
function qmulL(a: number[], b: number[]) { return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]; }
function qrotL(q: number[], v: number[]) { const u = [q[0], q[1], q[2]], c = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], t = c(u, v).map(x => x * 2), w = c(u, t); return [v[0] + t[0] * q[3] + w[0], v[1] + t[1] * q[3] + w[1], v[2] + t[2] * q[3] + w[2]]; }
// a capsule along the segment a-b, in a body at `origin` (unturned)
export function segmentCapsule(a: number[], b: number[], r: number, origin: number[] = [0, 0, 0], material?: string) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]), m = [(a[0] + b[0]) / 2 - origin[0], (a[1] + b[1]) / 2 - origin[1], (a[2] + b[2]) / 2 - origin[2]];
  // the capsule stands along y: turn y onto d
  const u = d.map(v => v / L), y = [0, 1, 0], c = y[0] * u[0] + y[1] * u[1] + y[2] * u[2];
  const ax = [y[1] * u[2] - y[2] * u[1], y[2] * u[0] - y[0] * u[2], y[0] * u[1] - y[1] * u[0]], s = Math.hypot(...ax);
  let quat: number[];
  if (s < 1e-9) quat = c > 0 ? [0, 0, 0, 1] : [1, 0, 0, 0];
  else { const ang = Math.atan2(s, c), k = Math.sin(ang / 2) / s; quat = [ax[0] * k, ax[1] * k, ax[2] * k, Math.cos(ang / 2)]; }
  return { capsule: [r5(L / 2), r], at: v5(m), quat: quat.map(r5), ...(material ? { material } : {}) };
}

// a U-channel rail along x from x0 to x1 (either way), its floor's top at y0 at x0 falling `slope` degrees, at z; with an
// end stop at x1 or not, and a back stop at x0. In a fixed body whose origin is [0, 0, 0] (world coordinates).
export function channel(name: string, x0: number, x1: number, y0: number, slope: number, z: number, o: { gap?: number, wall?: number, floor?: number, stopEnd?: boolean, stopStart?: boolean, stopHeight?: number, material?: string, trestleZ?: number } = {}) {
  const gap = o.gap ?? 0.019, wall = o.wall ?? 0.013, ft = o.floor ?? 0.006, dir = Math.sign(x1 - x0), L = Math.abs(x1 - x0), t = Math.tan(slope * DEG);
  const mid = (x0 + x1) / 2, yMid = y0 - t * L / 2, rot = [0, 0, dir > 0 ? -slope : slope];
  const shapes: any[] = [
    { box: [L / 2 / Math.cos(slope * DEG), ft / 2, gap / 2 + 0.004], at: v5([mid, yMid - ft / 2, z]), rotate: rot },
    { box: [L / 2 / Math.cos(slope * DEG), wall / 2, 0.002], at: v5([mid, yMid + wall / 2, z - gap / 2 - 0.002]), rotate: rot },
    { box: [L / 2 / Math.cos(slope * DEG), wall / 2, 0.002], at: v5([mid, yMid + wall / 2, z + gap / 2 + 0.002]), rotate: rot },
  ];
  if (o.stopEnd) shapes.push({ box: [0.003, 0.012, gap / 2 + 0.004], at: v5([x1 + dir * 0.003, y0 - t * L + 0.012, z]) });
  const sh = o.stopHeight ?? 0.024;
  if (o.stopStart) shapes.push({ box: [0.003, sh / 2, gap / 2 + 0.004], at: v5([x0 - dir * 0.003, y0 + sh / 2, z]) });
  // trestles under the rail every 0.15 m or so, down to the bench (behind the rail's centre line)
  const nT = Math.max(2, Math.round(L / 0.16));
  for (let k = 0; k <= nT; k++) {
    const x = x0 + (x1 - x0) * (k / nT), yTop = y0 - t * Math.abs(x - x0) - ft - 0.0005, h = yTop - BENCH_Y;
    if (h > 0.02) shapes.push({ box: [0.006, h / 2, 0.006], at: v5([x, BENCH_Y + h / 2, z - (o.trestleZ ?? 0.024)]), name: 'trestle' });
  }
  return { name, kind: 'fixed', material: o.material ?? 'oak', shapes, look: { kind: 'channel', x0, x1, y0, slope, z, gap, wall, floor: ft, stopEnd: !!o.stopEnd, stopStart: !!o.stopStart, stopHeight: sh } };
}

// a wire cage helix for the ball: the ball's centre runs round (cx, cz) at radius R from height y0 down `turns` turns of
// `pitch`, starting at angle a0 (radians; the ball at (cx + R cos a, y, cz + R sin a), heading the way a grows)
export function helix(name: string, cx: number, cz: number, R: number, y0: number, a0: number, turns: number, pitch: number, o: { wire?: number, per?: number, bank?: number, lead?: number, tail?: number } = {}) {
  const rw = o.wire ?? 0.0016, per = o.per ?? 40, reach = BALL_R + rw, lead = o.lead ?? 0.04, tail = o.tail ?? 0.03;
  // four wires, at angles from the banked 'down' (down and outward by the bank, where gravity and the turn's push point at
  // speed): two the ball rides on, a guard outside just above its middle, one inside below it; the top stays open. A
  // straight lead-in along the first tangent (under the rail that feeds it: the ball steps down onto the wires) and a
  // straight tail along the last, the bank eased in and out over a quarter turn.
  const bankMax = (o.bank ?? 25) * DEG, angles = [-35, 35, 95, -95].map(a => a * DEG);
  const L = turns * 2 * Math.PI * R, slope = pitch / (2 * Math.PI * R), a1 = a0 + turns * 2 * Math.PI;
  const frame = (sArc: number) => {
    // centre, outward radial (horizontal), bank, for arc length s from the helix's start (negative: the lead-in)
    if (sArc < 0) { const c = [cx + R * Math.cos(a0), y0 - sArc * slope, cz + R * Math.sin(a0)], t = [-Math.sin(a0), 0, Math.cos(a0)]; return { c: [c[0] + t[0] * sArc, c[1], c[2] + t[2] * sArc], out: [Math.cos(a0), 0, Math.sin(a0)], bank: 0 }; }
    if (sArc > L) { const c = [cx + R * Math.cos(a1), y0 - L * slope - (sArc - L) * slope, cz + R * Math.sin(a1)], t = [-Math.sin(a1), 0, Math.cos(a1)]; const d = sArc - L; return { c: [c[0] + t[0] * d, c[1], c[2] + t[2] * d], out: [Math.cos(a1), 0, Math.sin(a1)], bank: 0 }; }
    const a = a0 + sArc / R, ease = Math.min(1, sArc / (0.25 * 2 * Math.PI * R), (L - sArc) / (0.25 * 2 * Math.PI * R));
    return { c: [cx + R * Math.cos(a), y0 - sArc * slope, cz + R * Math.sin(a)], out: [Math.cos(a), 0, Math.sin(a)], bank: bankMax * ease * ease * (3 - 2 * ease) };
  };
  // (the guards stand a little clear of the ball, so it is never pinched between them)
  const wireAt = (sArc: number, ang: number) => { const f = frame(sArc), a = f.bank + ang, r = Math.abs(ang) > 60 * DEG ? reach + 0.0018 : reach; return [f.c[0] + f.out[0] * r * Math.sin(a), f.c[1] - r * Math.cos(a), f.c[2] + f.out[2] * r * Math.sin(a)]; };
  const step = 2 * Math.PI * R / per, N = Math.ceil((L + lead + tail) / step);
  const wires = angles.map(ang => { const pts: number[][] = []; for (let k = 0; k <= N; k++) pts.push(v5(wireAt(-lead + k * (L + lead + tail) / N, ang))); return pts; });
  // drawn as it collides (edition 2): each wire a tube through the points the ball runs on, and three posts it hangs from,
  // down to the bench, standing clear of the line the ball comes in and goes out along (z = cz - R: the lead-in and the tail)
  const draw: any[] = wires.map(pts => ({ tube: { points: pts, radius: rw, smooth: false }, segments: pts.length - 1, radial: 6, material: 'brass', look: 'brass' }));
  const postR = 0.0022, postH = y0 + 0.02 - 0.9;
  for (const a of [-0.45, 1.65, -2.6]) draw.push({ cylinder: [postH / 2, postR], segments: 8, at: v5([cx + Math.cos(a) * (R + 0.014), 0.9 + postH / 2, cz + Math.sin(a) * (R + 0.014)]), material: 'brass', look: 'brass' });
  return { name, kind: 'fixed', material: 'brass', draw, look: { kind: 'helix', cx, cz, R, y0, a0, turns, pitch, wire: rw, wires }, entry: v5(frame(0).c), exit: v5(frame(L).c), out: v5(frame(L + tail).c) };
}

// a domino or block standing at p (its foot on the bench), facing along `heading` (degrees about y: 0 = +x)
export function domino(name: string, p: number[], heading: number, size: number[] = [0.008, 0.05, 0.025], material = 'birch') {
  const [t, h, w] = size;
  // (bone-white with rounded edges, drawn and colliding alike; the pips are its faces' picture)
  return { name, at: v5([p[0], p[1] + h / 2 + 0.0002, p[2]]), rotate: [0, heading, 0], material, draw: [{ roundBox: [t / 2, h / 2, w / 2, r5(Math.min(t, w) * 0.18)], look: 'domino' }], look: { kind: 'domino', size } };
}

// a smooth path through points in xz (Catmull-Rom), sampled at even spacing
export function spaced(points: number[][], spacing: number) {
  const dense: number[][] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(i - 1, 0)], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(i + 2, points.length - 1)];
    for (let k = 0; k < 40; k++) {
      const t = k / 40, t2 = t * t, t3 = t2 * t;
      dense.push([0, 1].map(c => 0.5 * ((2 * p1[c]) + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3)));
    }
  }
  dense.push(points[points.length - 1]);
  const out = [dense[0]]; let acc = 0;
  for (let i = 1; i < dense.length; i++) {
    const d = Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]); acc += d;
    if (acc >= spacing) { out.push(dense[i]); acc = 0; }
  }
  return out.map((p, i) => { const q = out[Math.min(i + 1, out.length - 1)], r = out[Math.max(i - 1, 0)]; return { x: p[0], z: p[1], heading: -Math.atan2(q[1] - r[1], q[0] - r[0]) / DEG }; });
}


// an open box vessel's walls (a floor and four sides) in its body's frame, the inside from -w/2..w/2, 0..h, -d/2..d/2
export function boxVessel(w: number, h: number, d: number, t: number, material?: string, mass?: number) {
  const m: any = { ...(material ? { material } : {}), ...(mass ? { mass: mass / 5 } : {}) };
  return [
    { box: [w / 2 + t, t / 2, d / 2 + t], at: [0, -t / 2, 0], ...m },
    { box: [t / 2, h / 2, d / 2 + t], at: [-w / 2 - t / 2, h / 2, 0], ...m }, { box: [t / 2, h / 2, d / 2 + t], at: [w / 2 + t / 2, h / 2, 0], ...m },
    { box: [w / 2, h / 2, t / 2], at: [0, h / 2, -d / 2 - t / 2], ...m }, { box: [w / 2, h / 2, t / 2], at: [0, h / 2, d / 2 + t / 2], ...m },
  ];
}
// a tapered round vessel (a teacup): inside radius rb at the floor (y = 0) and rt at the rim (y = h), walls t thick as a ring
// of n boxes leaning out to follow the taper, round a floor; the inside of the walls is exactly the cone between
const qmul = (a: number[], b: number[]) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export function taperVessel(rb: number, rt: number, h: number, t: number, n = 10, material?: string, mass?: number) {
  const m: any = { ...(material ? { material } : {}), ...(mass ? { mass: mass / (n + 1) } : {}) };
  // (each wall runs a wall's thickness down past the floor's top, into the floor: no seam for the water at the corner)
  const k = (rt - rb) / h, r0 = rb - k * t, y0 = -t, tilt = Math.atan2(rt - r0, h - y0), slant = Math.hypot(h - y0, rt - r0), half = (rt + t) * Math.tan(Math.PI / n) + t * 0.5;
  const rc = (r0 + rt) / 2 + Math.cos(tilt) * t / 2, yc = (y0 + h) / 2 - Math.sin(tilt) * t / 2, qx = [Math.sin(tilt / 2), 0, 0, Math.cos(tilt / 2)];
  const out: any[] = [{ cylinder: [t / 2, rb + t], at: [0, -t / 2, 0], ...m }];
  for (let j = 0; j < n; j++) {
    const a = (j / n) * 2 * Math.PI, qy = [0, Math.sin(a / 2), 0, Math.cos(a / 2)];
    out.push({ box: [r5(half), r5(slant / 2), t / 2], at: [r5(Math.sin(a) * rc), r5(yc), r5(Math.cos(a) * rc)], quat: qmul(qy, qx).map(r5), ...m });
  }
  return out;
}
// a round vessel's walls as a ring of n boxes round a floor (inside radius r, height h, walls t thick), floor at y = 0
// (the walls run down through the floor to its underside: the floor is a rounded slab, and a seam where they met at its top
// let sand out where its edge curves away under them)
export function roundVessel(r: number, h: number, t: number, n = 8, material?: string, mass?: number, floor = t) {
  const m: any = { ...(material ? { material } : {}), ...(mass ? { mass: mass / (n + 1) } : {}) }, half = (r + t) * Math.tan(Math.PI / n) + t * 0.5;
  const out: any[] = [{ cylinder: [floor / 2, r + t], at: [0, -floor / 2, 0], ...m }];
  for (let k = 0; k < n; k++) { const a = (k / n) * 360; out.push({ box: [half, (h + floor) / 2, t / 2], at: [Math.sin(a * DEG) * (r + t / 2), (h - floor) / 2, Math.cos(a * DEG) * (r + t / 2)], rotate: [0, a, 0], ...m }); }
  return out;
}

// a pulley wheel of radius r tangent to the two lines a rope runs along into and out of the corner c (from a, on to b): its
// centre, on the bisector inside the corner, and the axis it turns about
export function sheaveAt(a: number[], c: number[], b: number[], r: number) {
  const u = vnormL([a[0] - c[0], a[1] - c[1], a[2] - c[2]]), w = vnormL([b[0] - c[0], b[1] - c[1], b[2] - c[2]]);
  const bis = vnormL([u[0] + w[0], u[1] + w[1], u[2] + w[2]]), half = Math.acos(Math.max(-1, Math.min(1, u[0] * w[0] + u[1] * w[1] + u[2] * w[2]))) / 2, d = r / Math.sin(half);
  const axis = vnormL([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]);
  return { centre: v5([c[0] + bis[0] * d, c[1] + bis[1] * d, c[2] + bis[2] * d]), axis };
}
// a brass sheave (a grooved wheel) turning about z, on an arm back to the wall at wallZ: drawn pieces in the world's frame
function sheaveOnWall(centre: number[], r: number, wallZ: number) {
  const back = wallZ + 0.002, front = centre[2] - 0.004;
  return [
    { cylinder: [0.002, r], segments: 20, at: centre, rotate: [90, 0, 0], look: 'brass' },
    { cylinder: [0.0015, r - 0.0025], segments: 20, at: [centre[0], centre[1], centre[2] - 0.0035], rotate: [90, 0, 0], look: 'brass' },
    { box: [0.004, 0.004, (front - back) / 2], at: v5([centre[0], centre[1], (front + back) / 2]), look: 'iron', material: 'iron' },
  ];
}

// ------------------------------------------------------------------ the machine
export function buildMachine() {
  const bodies: any[] = [], joints: any[] = [], ropes: any[] = [], rules: any[] = [], stages: any[] = [], measures: any[] = [];
  const heat: any[] = [], fuses: any[] = [], bellows: any[] = [], water: any[] = [], cloths: any[] = [], liquids: any[] = [], sands: any[] = [], gears: any[] = [], racks: any[] = [];
  const Y = BENCH_Y;
  // (canSleep: false is left only on parts that a contact sets going, which no rule acts on: a part a rule, a fuse or a
  // coupling starts, or one attached to it, is woken by the machine itself at edition 2 (wakeOnRule))
  bodies.push({ name: 'floor', kind: 'fixed', material: 'pine', at: [0, -0.05, 0], shapes: [{ box: [3, 0.05, 3] }], look: { kind: 'floor' } });
  bodies.push({ name: 'bench', kind: 'fixed', material: 'oak', at: [0, Y - BENCH.thick / 2, 0], shapes: [{ box: [(BENCH.x[1] - BENCH.x[0]) / 2, BENCH.thick / 2, (BENCH.z[1] - BENCH.z[0]) / 2], at: [0, 0, (BENCH.z[0] + BENCH.z[1]) / 2] }], look: { kind: 'bench' } });

  // ---- 1. the start: the ball waits behind a gate at the top of the first rail; the bell-push lifts the gate
  const Z1 = 0.2;
  // each rail catches the ball falling off the last one's end: it starts past that end, with a tall stop to turn it
  const slope = 3.5, drop = 0.06, endY = (r: any) => r.y0 - Math.tan(r.slope * DEG) * Math.abs(r.x1 - r.x0);
  const R1 = { x0: -1.22, x1: -0.9, y0: 1.42, slope };
  const R2 = { x0: -0.81, x1: -1.22, y0: endY(R1) - drop, slope };
  const R3 = { x0: -1.31, x1: -0.86, y0: endY(R2) - drop, slope };
  bodies.push(channel('rail1', R1.x0, R1.x1, R1.y0, R1.slope, Z1, { stopStart: true, trestleZ: 0.052 }));
  bodies.push(channel('rail2', R2.x0, R2.x1, R2.y0, R2.slope, Z1, { stopStart: true, stopHeight: 0.05, trestleZ: 0.038 }));
  bodies.push(channel('rail3', R3.x0, R3.x1, R3.y0, R3.slope, Z1, { stopStart: true, stopHeight: 0.05, trestleZ: 0.024 }));
  const ballStart = [R1.x0 + 0.02, R1.y0 - Math.tan(R1.slope * DEG) * 0.02 + BALL_R + 0.0003, Z1];
  bodies.push({ name: 'ball', at: v5(ballStart), material: 'steel', ccd: true, canSleep: false, shapes: [{ sphere: BALL_R }], radius: BALL_R, look: { kind: 'ball' } });
  bodies.push({ name: 'gate', kind: 'kinematic', material: 'brass', at: v5([ballStart[0] + 0.012, ballStart[1] + 0.004, Z1]), shapes: [{ box: [0.0015, 0.013, 0.012] }], look: { kind: 'gate' } });
  rules.push({ name: 'press', when: { at: 0.4 }, do: [{ move: { body: 'gate', by: [0, 0.032, 0], seconds: 0.25 } }] });
  stages.push({ name: 'press', title: 'The bell-push', caption: 'A press on the brass bell-push lifts the gate, and the steel ball sets off.', solver: 'machine: a rule moves a kinematic gate', when: { rule: 'press' }, done: { moved: ['ball', 0.03] }, window: [0.3, 1.5], focus: { part: 'ball' } });

  // ---- 2. the zig-zag rails
  stages.push({ name: 'rails', title: 'Three rails', caption: 'Down three zig-zag rails, dropping from each onto the next.', solver: 'machine: rolling with rolling resistance, continuous collision', when: { moved: ['ball', 0.05] }, done: { below: ['ball', R3.y0 + 0.01] }, window: [0.4, 6], focus: { part: 'ball' } });

  // ---- 3. the helix
  // (the lead-in starts 0.04 m before the helix proper, under rail 3's last few centimetres)
  const HR = 0.07, H = helix('helix', R3.x1 + 0.025, Z1 + HR, HR, endY(R3) + BALL_R - 0.0035 - 0.025 * Math.tan(slope * DEG), -Math.PI / 2, 3, 0.05, { lead: 0.04 });
  bodies.push(H);
  const helixExit = H.out;
  stages.push({ name: 'helix', title: 'The brass helix', caption: 'Round three turns of a brass wire helix.', solver: `machine: a ball in a cage of ${H.look.wires.reduce((n, w) => n + w.length - 1, 0)} capsules`, when: { inside: ['helix_top', 'ball'] }, done: { inside: ['helix_bottom', 'ball'] }, window: [1, 10], focus: { points: [[-0.83, 1.2, Z1 + 0.065], [-0.83, 1.05, Z1 + 0.065]] } });

  // ---- 4. the seesaw: the chute runs on, nearly flat, to an end wall with a gap in the floor before it; the ball drops
  // through into the cup on the seesaw's right arm. The arm rests level on its stop (the counterweight a little heavier
  // than the empty right side); with the ball it tips 22 degrees and pitches the domino standing on its tip onto the line.
  const exitY = helixExit[1] - BALL_R, wallX = -0.49, gapW = 0.024;
  bodies.push(channel('chute', helixExit[0] - 0.012, wallX - gapW, exitY + 0.0025, 1.5, Z1, { stopStart: false }));
  bodies.push({ name: 'chute_end', kind: 'fixed', material: 'oak', at: [wallX + 0.003, exitY + 0.012, Z1], shapes: [{ box: [0.003, 0.02, 0.016] }], look: { kind: 'block' } });
  // a brass drop tube under the gap, hung from the end block by a strap: however the ball comes off the end wall, it
  // leaves the tube going straight down into the cup (its bottom stands clear of the cup's walls, which tip away below it)
  {
    const top = exitY - 0.0095, bottom = 0.992, hh = (top - bottom) / 2, ri = 0.0115, ro = 0.0125, cx = wallX - gapW / 2;
    const flare = [[ri, -hh], [ro, -hh], [ro, hh - 0.006], [ro + 0.003, hh], [ri + 0.003, hh], [ri, hh - 0.006], [ri, -hh]].map(p => p.map(r5));
    const strapTop = exitY + 0.012 - 0.02, strapBot = top - 0.012;
    bodies.push({ name: 'drop_tube', kind: 'fixed', material: 'brass', at: v5([cx, (top + bottom) / 2, Z1]), draw: [
      { lathe: { profile: flare }, segments: 28, look: 'brass' },
      { box: [0.00275, (strapTop - strapBot) / 2, 0.004], at: v5([wallX + 0.003 - cx, (strapTop + strapBot) / 2 - (top + bottom) / 2, 0]), look: 'brass' },
    ] });
  }
  const SS = { cupX: 0.055, len: 0.23, tip: 0.104 };
  const cupWorldX = wallX - gapW / 2, pivotX = cupWorldX - SS.cupX, pivotY = Y + 0.06;
  const SSp = [pivotX, pivotY, Z1];
  bodies.push({
    name: 'seesaw', material: 'birch', at: SSp, canSleep: false,
    shapes: [
      { box: [SS.len / 2, 0.005, 0.014] },
      // the cup over the arm's right part: a floor and four low walls
      { box: [0.014, 0.002, 0.014], at: [SS.cupX, 0.007, 0] }, { box: [0.002, 0.009, 0.014], at: [SS.cupX - 0.016, 0.014, 0] }, { box: [0.002, 0.009, 0.014], at: [SS.cupX + 0.016, 0.014, 0] },
      { box: [0.014, 0.009, 0.002], at: [SS.cupX, 0.014, -0.016] }, { box: [0.014, 0.009, 0.002], at: [SS.cupX, 0.014, 0.016] },
      { cylinder: [0.0055, 0.0075], at: [-0.095, 0.0105, 0], material: 'brass' },
    ],
    look: { kind: 'seesaw', cupX: SS.cupX, len: SS.len },
  });
  bodies.push({ name: 'seesaw_stand', kind: 'fixed', material: 'oak', at: [pivotX, Y + 0.0275, Z1 - 0.024], shapes: [{ box: [0.012, 0.0275, 0.006] }], look: { kind: 'stand' } });
  joints.push({ name: 'seesaw_pivot', kind: 'hinge', a: 'seesaw', at: SSp, axis: [0, 0, 1], limits: [-22, 0], friction: 0.0005 });
  // the domino on the arm's tip
  bodies.push(domino('dom_tip', [pivotX + SS.tip, pivotY + 0.005, Z1], 0));
  stages.push({ name: 'seesaw', title: 'The seesaw', caption: 'Into the seesaw\'s cup: the arm tips and pitches its domino onto the line.', solver: 'machine: a hinge with limits and friction', when: { contact: ['ball', 'seesaw'] }, done: { turned: ['dom_tip', 30] }, window: [2, 14], focus: { part: 'seesaw' } });
  const tipX = pivotX + SS.tip;

  // ---- 5. the dominoes: a curve along the front of the bench
  // the line starts where the tipped domino lands: its top reaches about 0.04 m past the tip
  const d0 = tipX + 0.045;
  const line = spaced([[d0, Z1], [d0 + 0.1, Z1 + 0.05], [-0.2, Z1 - 0.03], [-0.06, Z1 + 0.02], [0.02, Z1]], 0.03);
  line.forEach((p, k) => bodies.push(domino(`dom${k}`, [p.x, Y, p.z], p.heading)));
  const nDom = line.length;
  stages.push({ name: 'dominoes', title: 'Dominoes', caption: `${nDom} dominoes in a curve across the bench.`, solver: 'machine: rigid bodies', when: { turned: ['dom0', 8] }, done: { turned: [`dom${nDom - 1}`, 45] }, window: [2, 16], focus: { points: [[-0.46, Y + 0.03, Z1], [0.02, Y + 0.03, Z1]] } });

  // ---- 6. growing dominoes: each about 1.36 times the last, up to an old book standing on end
  let gx = 0.02 + 0.034, size = [0.008, 0.05, 0.025];
  for (let k = 0; k < 4; k++) {
    size = size.map(v => v * 1.38);
    bodies.push(domino(`grow${k}`, [gx + size[0] / 2, Y, Z1], 0, size));
    gx += size[0] + size[1] * 0.5;
  }
  const BOOK = { t: 0.032, h: 0.24, w: 0.16 };
  bodies.push({ ...domino('book', [gx + BOOK.t / 2, Y, Z1], 0, [BOOK.t, BOOK.h, BOOK.w], 'paper'), mass: 0.55, draw: [{ roundBox: [BOOK.t / 2, BOOK.h / 2, BOOK.w / 2, 0.0025], look: 'book' }, { box: [BOOK.t * 0.45, BOOK.h * 0.48, BOOK.w * 0.485], at: [0, 0, 0.003], look: 'pages', collide: false }], look: { kind: 'book', size: [BOOK.t, BOOK.h, BOOK.w] } });
  const bookPivot = gx + BOOK.t;
  stages.push({ name: 'growing', title: 'Growing dominoes', caption: 'Each domino a good third bigger than the last, up to an old book.', solver: 'machine: rigid bodies, momentum handed up', when: { turned: ['grow0', 8] }, done: { turned: ['book', 8] }, window: [3, 20], focus: { points: [[0.05, Y + 0.05, Z1], [gx, Y + 0.16, Z1]] } });

  // ---- 7. the book flicks away the shield: a lit taper candle stands just behind the book's path with a brass shield
  // over its flame (it turns the hot plume aside); the shield swings on a post, and its arm reaches into the book's path.
  // The book's top strikes the arm about two-thirds of the way down.
  const Z2 = 0.055, CANDLE = { r: 0.0085, h: 0.115, holder: 0.094 };
  const wickY = Y + CANDLE.holder + CANDLE.h, shieldY = wickY + 0.016;
  // the arm runs out level from the shield's hinge, then down into the book's path, where the book's top passes that height
  const armY = Y + 0.17, xArm = bookPivot + Math.sqrt(BOOK.h ** 2 - (armY - Y) ** 2) - 0.004;
  const xC = xArm - 0.03, wick = [xC, wickY, Z2];
  bodies.push({ name: 'candle', kind: 'fixed', material: 'wax', at: [xC, Y, Z2], draw: [
    { lathe: { profile: candlestickProfile(CANDLE.holder) }, segments: 32, material: 'brass', look: 'brass' },
    { lathe: { profile: candleProfile(CANDLE.r, CANDLE.h) }, segments: 24, at: [0, CANDLE.holder, 0], look: 'wax' },
    { cylinder: [0.004, 0.0006], segments: 6, at: [0, CANDLE.holder + CANDLE.h + 0.003, 0], look: 'wick' }], look: { kind: 'candle', ...CANDLE } });
  heat.push({ name: 'candle', kind: 'flame', at: v5([wick[0], wick[1] + 0.012, Z2]), temperature: 1400, radius: 0.0055, height: 0.05, h: 60, eps: 0.12, on: false });
  // the shield: a post at the candle's back right, a plate over the flame, an arm out to the book's path
  const postAt = [xArm, Y, Z2 - 0.02];
  bodies.push({ name: 'shield_post', kind: 'fixed', material: 'brass', at: [postAt[0], Y + (shieldY - Y) / 2, postAt[2]], shapes: [{ cylinder: [(shieldY - Y) / 2, 0.003] }], look: { kind: 'rod' } });
  const shDrop = shieldY + 0.004 - armY;
  bodies.push({ name: 'shield', material: 'brass', at: [postAt[0], shieldY + 0.004, postAt[2]], canSleep: false, mass: 0.0458, draw: [
    { cylinder: [0.00075, 0.024], segments: 28, at: [-0.03, 0, 0.02], look: 'brass' },
    { cylinder: [0.003, 0.005], segments: 12, look: 'brass' },
    { cylinder: [0.055, 0.0018], segments: 8, at: [0, 0, 0.055], rotate: [90, 0, 0], look: 'brass' },
    { cylinder: [shDrop / 2, 0.0018], segments: 8, at: [0, -shDrop / 2, 0.11], look: 'brass' },
    { sphere: 0.0035, segments: 10, at: [0, -shDrop, 0.11], look: 'brass' },
  ], look: { kind: 'shield', drop: shieldY + 0.004 - armY } });
  joints.push({ name: 'shield_hinge', kind: 'hinge', a: 'shield', at: [postAt[0], shieldY + 0.004, postAt[2]], axis: [0, 1, 0], limits: [-1, 110], friction: 0.0004 });
  rules.push({ name: 'flame_free', when: { angle: ['shield_hinge', '>', 15] }, do: [{ heat: 'candle', on: true }] });
  stages.push({ name: 'book', title: 'The book', caption: 'The book topples and flicks aside the brass shield over the candle.', solver: 'machine: rigid bodies, a hinge', when: { turned: ['book', 8] }, done: { angle: ['shield_hinge', '>', 15] }, window: [4, 24], focus: { points: [[bookPivot, Y + 0.1, Z1], [xC, Y + 0.12, Z2]] } });

  // ---- 8. the string: from a hook on a post, across just over the flame, round a pulley, down to an iron weight
  const strY = wick[1] + 0.036;
  const hookAt = [xC - 0.09, strY, Z2], pulleyAt = [xC + 0.075, strY, Z2];
  const WT = { r: 0.024, hh: 0.016 }, weightX = pulleyAt[0] + 0.008, weightY = strY - 0.05;
  // (its wheel: the string runs over its top and down its right side, on an arm from the back post)
  const stringWheel = [{ cylinder: [0.002, 0.008], segments: 20, at: v5([pulleyAt[0], strY - 0.008, Z2]), rotate: [90, 0, 0], look: 'brass' }, { box: [0.003, 0.003, 0.0375], at: v5([pulleyAt[0], strY - 0.008, Z2 - 0.0415]), look: 'iron', material: 'iron' }];
  bodies.push({ name: 'string_posts', kind: 'fixed', material: 'oak', at: [0, 0, 0], shapes: [
    { box: [0.006, (strY - Y) / 2 + 0.01, 0.006], at: [hookAt[0] - 0.008, Y + (strY - Y) / 2 + 0.01, Z2] },
    { box: [0.006, (strY - Y) / 2 + 0.02, 0.006], at: [pulleyAt[0], Y + (strY - Y) / 2 + 0.02, Z2 - 0.085] }], look: { kind: 'posts', hook: hookAt, pulley: pulleyAt } });
  bodies.push({ name: 'string_wheel', kind: 'fixed', material: 'brass', at: [0, 0, 0], draw: stringWheel, look: { kind: 'wheel' } });
  bodies.push({ name: 'weight', material: 'iron', at: [weightX, weightY, Z2], mass: 0.42, draw: [{ lathe: { profile: weightProfile(WT.r, WT.hh) }, segments: 28, look: 'iron' }, { torus: [0.005, 0.0012], segments: 16, radial: 8, at: [0, WT.hh + 0.008, 0], look: 'iron' }], look: { kind: 'weight' } });
  ropes.push({ name: 'string', ends: [{ world: hookAt }, { body: 'weight', at: [weightX, weightY + WT.hh + 0.01, Z2] }], over: [[pulleyAt[0], pulleyAt[1], Z2], [weightX, pulleyAt[1] - 0.008, Z2]], look: { kind: 'string' } });
  fuses.push({ name: 'string', rope: 'string', at: v5([wick[0], strY, Z2]), diameter: 0.0012, material: 'cotton' });
  stages.push({ name: 'fuse', title: 'The candle and the string', caption: 'The flame reaches the cotton string, which catches and burns through.', solver: 'machine: a fuse (lumped heating to ignition, then burning)', when: { rule: 'flame_free' }, done: { fuse: ['string', 'parted'] }, window: [6, 34], focus: { points: [wick, [wick[0], strY, Z2]] }, slow: 0.6 });

  // ---- 10-11. the weight drops on the bellows; the bellows blow down the trough
  // boards hinged at the nozzle end (+x), the top one open 20 degrees and held by the hinge's friction
  const BL = { L: 0.24, W: 0.12, open: 22 }, hingeX = weightX + BL.L - 0.035, boardY = Y + 0.075;
  bodies.push({ name: 'bellows_base', kind: 'fixed', material: 'oak', at: [hingeX - BL.L / 2, boardY - 0.005, Z2], shapes: [{ box: [BL.L / 2, 0.005, BL.W / 2] }, { box: [0.015, (boardY - 0.01 - Y) / 2, 0.03], at: [-BL.L / 2 + 0.05, -0.005 - (boardY - 0.01 - Y) / 2, 0] }, { box: [0.015, (boardY - 0.01 - Y) / 2, 0.03], at: [BL.L / 2 - 0.05, -0.005 - (boardY - 0.01 - Y) / 2, 0] }], look: { kind: 'bellows_base', L: BL.L, W: BL.W } });
  bodies.push({ name: 'bellows_top', material: 'oak', at: [hingeX - BL.L / 2 * Math.cos(BL.open * DEG), boardY + 0.005 + BL.L / 2 * Math.sin(BL.open * DEG), Z2], rotate: [0, 0, -BL.open], shapes: [{ box: [BL.L / 2, 0.005, BL.W / 2] }], canSleep: false, look: { kind: 'bellows_top', L: BL.L, W: BL.W } });
  joints.push({ name: 'bellows_hinge', kind: 'hinge', a: 'bellows_top', at: [hingeX, boardY + 0.005, Z2], axis: [0, 0, 1], limits: [0, BL.open - 1], motor: { target: -7, stiffness: 1.3, damping: 0.01 } });
  const nozzle = [hingeX + 0.04, boardY + 0.002, Z2];
  bellows.push({ name: 'bellows', joint: 'bellows_hinge', length: BL.L, width: BL.W, open: BL.open, sign: -1, nozzle: { body: 'bellows_base', at: nozzle, dir: [Math.cos(7 * DEG), Math.sin(7 * DEG), 0], diameter: 0.02 } });
  stages.push({ name: 'weight', title: 'The iron weight', caption: 'With the string gone, the iron weight drops onto the bellows.', solver: 'machine: a rope cut, a falling body', when: { rope: ['string', 'cut'] }, done: { hit: ['weight', 'bellows_top'] }, window: [8, 34], focus: { points: [[weightX, weightY, Z2], [hingeX, boardY, Z2]] } });
  stages.push({ name: 'bellows', title: 'The bellows', caption: 'The boards close and blow a jet of air down the trough.', solver: 'machine: bellows (V = L\u00b2W sin\u03b8 / 2, the jet by continuity, its back-pressure)', when: { hit: ['weight', 'bellows_top'] }, done: { angle: ['bellows_hinge', '>', 10] }, window: [8, 36], focus: { points: [[weightX, Y + 0.06, Z2], [nozzle[0], nozzle[1], Z2]] }, slow: 0.5 });

  // ---- 12. the boat: a little hull with a square sail on the water of a trough; the jet fills the sail
  const TR = { x0: nozzle[0] + 0.02, x1: nozzle[0] + 0.02 + 0.36, w: 0.07, floor: Y + 0.004, level: Y + 0.05, wall: 0.064 };
  const tz = Z2, tw = 0.004;
  bodies.push({ name: 'trough', kind: 'fixed', material: 'copper', at: [0, 0, 0], shapes: [
    { box: [(TR.x1 - TR.x0) / 2 + tw, tw / 2, TR.w / 2 + tw], at: [(TR.x0 + TR.x1) / 2, TR.floor - tw / 2, tz] },
    { box: [(TR.x1 - TR.x0) / 2 + tw, TR.wall / 2, tw / 2], at: [(TR.x0 + TR.x1) / 2, TR.floor + TR.wall / 2, tz - TR.w / 2 - tw / 2] },
    { box: [(TR.x1 - TR.x0) / 2 + tw, TR.wall / 2, tw / 2], at: [(TR.x0 + TR.x1) / 2, TR.floor + TR.wall / 2, tz + TR.w / 2 + tw / 2] },
    { box: [tw / 2, TR.wall / 2, TR.w / 2], at: [TR.x0 - tw / 2, TR.floor + TR.wall / 2, tz] },
    { box: [tw / 2, TR.wall / 2, TR.w / 2], at: [TR.x1 + tw / 2, TR.floor + TR.wall / 2, tz] },
  ], look: { kind: 'trough', ...TR, z: tz } });
  water.push({ name: 'trough', min: [TR.x0, TR.floor, tz - TR.w / 2], max: [TR.x1, TR.level, tz + TR.w / 2], level: TR.level, density: 1000 });
  const HULL = { l: 0.07, h: 0.022, w: 0.032 }, boatX = TR.x0 + 0.075, mastH = 0.09;
  const boatAt = [boatX, TR.level + 0.002, tz];
  bodies.push({
    name: 'boat', material: 'pine', at: boatAt, canSleep: false, rotations: [false, true, false], float: { water: 'trough', volume: HULL.l * HULL.h * HULL.w, drag: [0.5, 0.8] }, damping: [0, 2],
    // (a painted hull with a pointed bow, a deck, its mast and yard: drawn as they float and collide)
    draw: [
      { extrude: { outline: boatOutline(HULL.l, HULL.w), depth: HULL.h }, at: [0, -HULL.h / 4, 0], quat: xyz(-Math.PI / 2, 0, 0), look: 'boat-paint' },
      { box: [HULL.l * 0.4, 0.001, HULL.w * 0.375], at: [0, HULL.h / 4 + 0.001, 0], look: 'deck' },
      { cylinder: [mastH / 2, 0.0019], segments: 8, at: [-0.008, mastH / 2, 0], density: 400, look: 'deck' },
      { cylinder: [0.029, 0.0013], segments: 6, at: [-0.008, mastH - 0.006, 0], rotate: [90, 0, 0], density: 400, look: 'deck' },
    ],
    look: { kind: 'boat', hull: HULL, mast: mastH },
  });
  const sail = { w: 0.052, h: 0.06 };
  cloths.push({ name: 'sail', size: [sail.w, sail.h], cells: [8, 9], at: v5([boatX - 0.006, boatAt[1] + mastH - 0.007, tz - sail.w / 2]), rotate: [0, -90, 0], density: 0.12, bend: 0.02, drag: 0.7, damping: 0.6, substeps: 20,
    pins: [{ edge: 'top', body: 'boat' }, { points: [[0, 9], [8, 9]], body: 'boat' }], wind: { jet: 'bellows' } });
  // the trip at the far end: a paddle hanging into the trough, hinged above the water
  const tripX = TR.x1 - 0.03;
  bodies.push({ name: 'trip', material: 'birch', at: [tripX, TR.level + 0.015, tz], shapes: [{ box: [0.0015, 0.022, 0.018] }], canSleep: false, look: { kind: 'trip' } });
  joints.push({ name: 'trip_hinge', kind: 'hinge', a: 'trip', at: [tripX, TR.level + 0.037, tz], axis: [0, 0, 1], limits: [-2, 70], friction: 0.00005 });
  stages.push({ name: 'sail', title: 'The sail', caption: 'The jet fills the little square sail; the boat crosses the trough and bumps the trip.', solver: 'cloth (its pull on the mast) and a floating hull', when: { all: [{ stage: 'bellows' }, { speed: ['boat', 0.06] }] }, done: { angle: ['trip_hinge', '>', 15] }, window: [9, 44], focus: { part: 'boat' } });
  const TRIP = { x: tripX, z: tz };

  // ================================================================== the back row, right to left
  // ---- 13. the trip lets the wrecking ball go: an iron ball on a chain from a bracket high on the right, held back toward
  // the front by a cord whose loop the trip's arm pulls off its pin
  const PV = [TRIP.x + 0.026, 1.56, -0.075], CHAIN = 0.5, BALLR = 0.03, held = 50;
  const wball = [PV[0], PV[1] - CHAIN * Math.cos(held * DEG), PV[2] + CHAIN * Math.sin(held * DEG)];
  // (held fixed until the latch lets go: a body hung on two taut lines jitters for the whole run before it)
  // (a hollow iron ball, 3 kg: solid it would be 7 kg, so much heavier than the pot's shards that it sank into them)
  // (it collides as the faceted sphere it is drawn as: the shards are hulls, and Rapier's contacts between a ball and a
  // small hull can let the ball into it, between two hulls they do not)
  bodies.push({ name: 'wball', kind: 'fixed', material: 'iron', at: v5(wball), draw: [{ sphere: BALLR, segments: 32, rings: 20, collide: 'hull', mass: 3, look: 'iron' }, { torus: [0.006, 0.0018], segments: 16, radial: 8, at: [0, BALLR + 0.004, 0], mass: 0.01, look: 'iron' }], ccd: true, look: { kind: 'wball' } });
  bodies.push({ name: 'gantry', kind: 'fixed', material: 'iron', at: [0, 0, 0], shapes: [
    { box: [0.012, (PV[1] + 0.03 - Y) / 2, 0.012], at: [PV[0] + 0.07, Y + (PV[1] + 0.03 - Y) / 2, -0.4] },
    { box: [0.008, 0.008, 0.17], at: [PV[0] + 0.07, PV[1] + 0.022, -0.24] }, { box: [0.04, 0.008, 0.008], at: [PV[0] + 0.035, PV[1] + 0.022, PV[2]] }],
    look: { kind: 'gantry', pivot: PV } });
  const hook2 = [PV[0], wball[1], 0.405];
  bodies.push({ name: 'hold_post', kind: 'fixed', material: 'oak', at: [hook2[0], Y + (hook2[1] - Y) / 2, hook2[2]], shapes: [{ box: [0.008, (hook2[1] - Y) / 2, 0.008] }], look: { kind: 'post' } });
  ropes.push({ name: 'chain', ends: [{ world: PV }, { body: 'wball', at: v5(wball) }], look: { kind: 'chain', toSurface: BALLR } });
  ropes.push({ name: 'hold', ends: [{ body: 'wball', at: v5(wball) }, { world: hook2 }], look: { kind: 'cord', toSurface: BALLR } });
  rules.push({ name: 'release', when: { angle: ['trip_hinge', '>', 15] }, do: [{ cut: 'hold' }, { release: 'wball' }] });
  stages.push({ name: 'release', title: 'The wrecking ball', caption: 'The trip pulls the latch, and an iron ball swings down on its chain.', solver: 'machine: a rope (taut only), a pendulum', when: { rope: ['hold', 'cut'] }, done: { below: ['wball', PV[1] - CHAIN + 0.02] }, window: [10, 50], focus: { part: 'wball' } });

  // ---- 14. the terracotta pot at the bottom of the swing (its pieces from fracture, glued until struck)
  const POT = { h: 0.08, rTop: 0.042, rBot: 0.03, t: 0.006 }, potAt = [PV[0], PV[1] - CHAIN + BALLR - 0.012 - POT.h, PV[2] - 0.035];
  bodies.push({ name: 'pot_stand', kind: 'fixed', material: 'oak', at: [potAt[0], Y + (potAt[1] - Y) / 2, potAt[2]], shapes: [{ box: [0.035, (potAt[1] - Y) / 2, 0.035] }], look: { kind: 'stand' } });
  bodies.push({ name: 'pot', material: 'terracotta', at: v5(potAt), piecesFrom: 0, breakable: 25, canSleep: false, ccd: true, shapes: [], look: { kind: 'pot', ...POT } });
  stages.push({ name: 'smash', title: 'The pot', caption: 'The ball smashes clean through a terracotta pot.', solver: 'fracture (Voronoi pieces), glue that breaks past its strength', when: { hit: ['wball', 'pot'] }, done: { after: [{ hit: ['wball', 'pot'] }, 0.1] }, window: [10, 52], focus: { points: [[potAt[0], potAt[1] + 0.04, potAt[2]]] }, slow: 0.25 });

  // ---- 15. the jug: copper, on a cradle that tips it backward over its lip into the cup on the balance
  const JUG = { w: 0.05, h: 0.1, d: 0.06, t: 0.008 }, jugAt = [PV[0], Y + 0.155, -0.198];
  // (copper plate, drawn as thick as the water needs it: a floor, four walls, the lid over the front two thirds that stops it
  // slopping out when struck, a rolled lip on the back wall it pours over, a handle, the knuckles it turns on, and a sight
  // glass in each side wall, so the water can be seen going down as it pours)
  const JW = JUG.w / 2, JT = JUG.t, JD = JUG.d / 2, wz = 0.018, wy0 = 0.02, wy1 = 0.08, sideM = 0.03;
  const side = (sx: number) => {
    const x = sx * (JW + JT / 2), zo = (JD + JT - wz) / 2;
    return [
      { box: [JT / 2, wy0 / 2, JD + JT], at: v5([x, wy0 / 2, 0]), mass: r5(sideM * 0.2), look: 'copper' },
      { box: [JT / 2, (JUG.h - wy1) / 2, JD + JT], at: v5([x, (wy1 + JUG.h) / 2, 0]), mass: r5(sideM * 0.2), look: 'copper' },
      { box: [JT / 2, (wy1 - wy0) / 2, zo], at: v5([x, (wy0 + wy1) / 2, -(wz + zo)]), mass: r5(sideM * 0.158), look: 'copper' },
      { box: [JT / 2, (wy1 - wy0) / 2, zo], at: v5([x, (wy0 + wy1) / 2, wz + zo]), mass: r5(sideM * 0.158), look: 'copper' },
      { box: [JT / 2, (wy1 - wy0) / 2, wz], at: v5([x, (wy0 + wy1) / 2, 0]), mass: r5(sideM * 0.284), material: 'glass', look: 'sightglass' },
    ];
  };
  bodies.push({ name: 'jug', material: 'copper', at: v5(jugAt), draw: [
    { box: [JW + JT, JT / 2, JD + JT], at: [0, -JT / 2, 0], mass: 0.03, look: 'copper' },
    ...side(-1), ...side(1),
    { box: [JW, JUG.h / 2, JT / 2], at: v5([0, JUG.h / 2, -JD - JT / 2]), mass: 0.03, look: 'copper' },
    { box: [JW, JUG.h / 2, JT / 2], at: v5([0, JUG.h / 2, JD + JT / 2]), mass: 0.03, look: 'copper' },
    // a lid over the front two thirds: struck, the water sloshes against it instead of out over the front; it pours from the
    // open back third, over the lip, into the cup
    { box: [JW + JT, JT / 2, JUG.d / 3 + JT / 2], at: v5([0, JUG.h + JT / 2, JD - JUG.d / 3 + JT / 2]), mass: 0.01, look: 'copper' },
    { cylinder: [JW + JT, 0.0022], segments: 10, at: v5([0, JUG.h + 0.0005, -JD - JT / 2]), rotate: [0, 0, 90], mass: 0.002, look: 'copper' },
    { torus: [0.026, 0.003, Math.PI], segments: 14, radial: 8, at: v5([0, 0.055, JD + JT]), quat: xyz(0, Math.PI / 2, -Math.PI / 2), mass: 0.01, look: 'copper' },
    // (the knuckles under its floor that ride on the cradle's axle)
    ...[-1, 1].map(sx => ({ box: [0.004, 0.0035, 0.005], at: v5([sx * (JW + JT - 0.004), -JT - 0.0035, -0.007]), mass: 0.004, look: 'brass', material: 'brass' }))], look: { kind: 'jug', ...JUG, lid: JUG.d * 2 / 3 } });
  // the cradle pivots a little behind the jug's middle, on a narrow post: it stands on its front stop (the hinge's limit),
  // and tips back once pushed past about twenty degrees
  const jugHinge = [jugAt[0], jugAt[1] - JUG.t - 0.001, jugAt[2] - 0.007];
  // (the post stops well under the pin, so the jug's heel clears it as it tips)
  // (a cradle you can read: the oak post, a brass crossbar on it, two brass brackets up either side of the jug, and the axle
  // through them under its floor that it turns on; the jug's heel clears the crossbar as it tips, as it clears the post)
  const postTop = jugHinge[1] - 0.026, postH = postTop - Y, jx = JUG.w / 2 + JUG.t + 0.006;
  bodies.push({ name: 'jug_stand', kind: 'fixed', material: 'oak', at: [jugAt[0], Y + postH / 2, jugHinge[2]], shapes: [
    { box: [0.012, postH / 2, 0.005] },
    { box: [jx + 0.002, 0.003, 0.005], at: v5([0, postH / 2 - 0.003, 0]), material: 'brass' },
    { box: [0.002, (jugHinge[1] + 0.007 - postTop) / 2, 0.006], at: v5([-jx, postH / 2 + (jugHinge[1] + 0.007 - postTop) / 2 - 0.006, 0]), material: 'brass' },
    { box: [0.002, (jugHinge[1] + 0.007 - postTop) / 2, 0.006], at: v5([jx, postH / 2 + (jugHinge[1] + 0.007 - postTop) / 2 - 0.006, 0]), material: 'brass' },
    { cylinder: [jx + 0.002, 0.0022], at: v5([0, jugHinge[1] - (Y + postH / 2), 0]), rotate: [0, 0, 90], material: 'steel' }], look: { kind: 'cradle', pin: jugHinge, half: jx } });
  // (a dashpot on the cradle tips it steadily, and its stop at 72 degrees holds the lip just over the cup)
  joints.push({ name: 'jug_tilt', kind: 'hinge', a: 'jug', at: v5(jugHinge), axis: [1, 0, 0], limits: [-72, 1], damping: 0.2 });
  stages.push({ name: 'tip', title: 'The copper jug', caption: 'It strikes the copper jug, which tips back on its cradle.', solver: 'machine: a hinge with limits', when: { angle: ['jug_tilt', '<', -8] }, done: { angle: ['jug_tilt', '<', -50] }, window: [10, 54], focus: { part: 'jug' } });

  // ---- 16-17. the balance: a beam on a pivot with two pans hanging level; the cup on the right pan, a brass weight on the
  // left; when the cup holds enough water the beam tips and its arm pulls the pin from the hopper's gate
  // (the pans hang in front of the beam on stirrups, so the jug pours past the beam into the cup)
  const BAL = { x: PV[0] - 0.1, y: Y + 0.135, z: -0.39, half: 0.1, drop: 0.09, fwd: 0.072 };
  const cupR = 0.05, cupH = 0.045;
  // (the beam starts where it rests, on its stop with the weight's side down: nothing jolts the pans into swinging)
  const tilt0 = 12, cT = Math.cos(tilt0 * DEG), sT = Math.sin(tilt0 * DEG);
  const endR = [BAL.x + BAL.half * cT, BAL.y + BAL.half * sT, BAL.z], endL = [BAL.x - BAL.half * cT, BAL.y - BAL.half * sT, BAL.z];
  bodies.push({ name: 'beam', material: 'brass', at: [BAL.x, BAL.y, BAL.z], rotate: [0, 0, tilt0], draw: [{ box: [BAL.half, 0.004, 0.006], mass: 0.04, look: 'brass' }, { cone: [0.04, 0.003], segments: 8, at: [0, 0.045, 0.007], mass: 0.004, look: 'brass' }, ...[-1, 1].map(sx => ({ sphere: 0.0055, segments: 12, at: [sx * BAL.half, 0, 0], mass: 0.0005, look: 'brass' }))], look: { kind: 'beam', half: BAL.half } });
  bodies.push({ name: 'bal_stand', kind: 'fixed', material: 'oak', at: [BAL.x, Y + (BAL.y - 0.01 - Y) / 2, BAL.z - 0.02], shapes: [{ box: [0.012, (BAL.y - 0.01 - Y) / 2, 0.006] }], look: { kind: 'post' } });
  joints.push({ name: 'balance', kind: 'hinge', a: 'beam', at: [BAL.x, BAL.y, BAL.z], axis: [0, 0, 1], limits: [-2 * tilt0, 0], friction: 0.0015 });
  const panRY = endR[1] - BAL.drop, panLY = endL[1] - BAL.drop;
  const stirrup = (mass: number) => [{ box: [0.0015, BAL.drop / 2, 0.0015], at: [0, BAL.drop / 2, -BAL.fwd + 0.002], mass }, { box: [0.0015, 0.0015, (BAL.fwd - 0.045) / 2], at: [0, 0.004, -(BAL.fwd + 0.045) / 2], mass }];
  // (a shallow brass dish; on the right a stoneware cup as thick as the water needs its walls, its floor where theirs is)
  const dish = (r: number) => ({ lathe: { profile: [[0, -0.002], [r, -0.002], [r + 0.002, 0.004], [r - 0.001, 0.004], [0, 0.0005]] }, segments: 40, mass: 0.03, look: 'brass' });
  const stirrupD = BAL.drop, cupT = 0.008, cupTop = cupH + 0.006;
  const stirrupDraw = [{ box: [0.0015, stirrupD / 2, 0.0015], at: [0, stirrupD / 2, -BAL.fwd + 0.002], mass: 0.002, look: 'brass' }, { box: [0.0015, 0.0015, (BAL.fwd - 0.045) / 2], at: [0, 0.004, -(BAL.fwd + 0.045) / 2], mass: 0.002, look: 'brass' }];
  bodies.push({ name: 'pan_r', material: 'brass', at: v5([endR[0], panRY, BAL.z + BAL.fwd]), draw: [dish(0.05),
    { lathe: { profile: [[0, 0.0025], [cupR + cupT - 0.002, 0.0025], [cupR + cupT, 0.0045], [cupR + cupT, cupTop - 0.002], [cupR + cupT - 0.002, cupTop + 0.0005], [cupR + 0.0015, cupTop + 0.0005], [cupR, cupTop - 0.0015], [cupR, 0.008], [cupR - 0.002, 0.006], [0, 0.006]] }, segments: 40, material: 'ceramic', mass: 0.07, look: 'stoneware' },
    ...stirrupDraw], look: { kind: 'pan', cup: { r: cupR, h: cupH }, fwd: BAL.fwd, drop: BAL.drop } });
  bodies.push({ name: 'pan_l', material: 'brass', at: v5([endL[0], panLY, BAL.z + BAL.fwd]), draw: [dish(0.045),
    { lathe: { profile: [[0, 0.002], [0.02, 0.002], [0.02, 0.022], [0.012, 0.026], [0.012, 0.032], [0.006, 0.036], [0, 0.036]] }, segments: 28, mass: 0.1, look: 'brass' },
    ...stirrupDraw], look: { kind: 'pan', weight: true, fwd: BAL.fwd, drop: BAL.drop } });
  joints.push({ name: 'pan_r_hang', kind: 'hinge', a: 'pan_r', b: 'beam', at: v5(endR), axis: [0, 0, 1], friction: 0.0008 });
  joints.push({ name: 'pan_l_hang', kind: 'hinge', a: 'pan_l', b: 'beam', at: v5(endL), axis: [0, 0, 1], friction: 0.0008 });
  const panY = panRY;
  liquids.push({ name: 'water', min: v5([BAL.x + BAL.half - 0.07, Y + 0.01, BAL.z + BAL.fwd - 0.06]), max: v5([BAL.x + BAL.half + 0.07, jugAt[1] + JUG.h + 0.03, jugAt[2] + JUG.d / 2 + 0.03]), dx: 0.004, seconds: 5, cache: { fps: 30 },
    fill: [{ body: 'jug', box: [[-JUG.w / 2 + 0.002, 0.002, -JUG.d / 2 + 0.002], [JUG.w / 2 - 0.002, 0.08, JUG.d / 2 - 0.002]] }], walls: ['jug', 'pan_r'],
    // where the water belongs: in the jug, in the cup, or falling between them (the column over the cup, up past the jug's lip)
    keep: [{ body: 'jug', box: [[-JUG.w / 2 - 0.005, -0.005, -JUG.d / 2 - 0.005], [JUG.w / 2 + 0.005, JUG.h + 0.02, JUG.d / 2 + 0.005]] },
      { body: 'pan_r', cyl: { r: [cupR + 0.005, cupR + 0.005], y: [0.001, cupH + 0.04] } },
      { box: [v5([endR[0] - cupR - 0.012, panRY + 0.02, BAL.z + BAL.fwd - cupR - 0.012]), v5([endR[0] + cupR + 0.012, jugAt[1] + JUG.h + 0.05, BAL.z + BAL.fwd + cupR + 0.012])] }],
    measures: [{ name: 'cup_litres', body: 'pan_r', box: [[-cupR, 0.004, -cupR], [cupR, cupH + 0.01, cupR]], weigh: true }, { name: 'jug_litres', body: 'jug', box: [[-JUG.w / 2, 0, -JUG.d / 2], [JUG.w / 2, JUG.h + 0.01, JUG.d / 2]], weigh: true }], standin: [{ load: { body: 'pan_r', mass: 0.1, over: 2, at: [endR[0], panY + 0.01, BAL.z + BAL.fwd] } }, { measure: ['cup_litres', 0.1, 2] }] });
  rules.push({ name: 'pour', when: { angle: ['jug_tilt', '<', -20] }, do: [{ start: 'water' }] });
  stages.push({ name: 'pour', title: 'Water', caption: 'Water pours from the jug into the cup on the balance.', solver: 'liquid (GPU): the jug and the cup are solids the water moves with and pushes on', when: { started: 'water' }, done: { measure: ['cup_litres', '>', 0.03] }, window: [10, 60], focus: { points: [[jugAt[0], jugAt[1] + 0.05, jugAt[2] - 0.08], [BAL.x + BAL.half, panY, BAL.z + BAL.fwd]] }, slow: 0.5 });

  // ---- 18. the sand: the balance tips, its left arm lifts the pin, the gate under the hopper snaps open
  // the hopper: a feed hopper against the wall, its back vertical, its sides and front sloping in to an outlet at the back
  // (so the bucket's rope runs straight up just behind it); its origin at the outlet's back edge
  const HOP = { x: BAL.x - BAL.half - 0.125, zb: -0.29, outY: 1.3, top: 0.11, depth: 0.1, out: 0.036, h: 0.09 };
  // (made of copper plate three of the sand's cells thick (through two it can be pressed), and drawn as exactly these plates: nothing the sand can rest on or
  // sink into that is not drawn; each plate runs a little past its neighbours, so the corners are closed)
  const hopShapes: any[] = [], wallT = 0.003, sideA = Math.atan((HOP.top - HOP.out) / 2 / HOP.h), frontA = Math.atan((HOP.depth - HOP.out) / HOP.h);
  hopShapes.push({ box: [HOP.top / 2 + wallT, HOP.h / 2, wallT / 2], at: [0, HOP.h / 2, -wallT / 2] });
  for (const sx of [1, -1]) hopShapes.push({ box: [wallT / 2, HOP.h / 2 / Math.cos(sideA), HOP.depth / 2 + wallT], at: [sx * ((HOP.out + HOP.top) / 4 + wallT / 2 / Math.cos(sideA)), HOP.h / 2, HOP.depth / 2], rotate: [0, 0, -sx * sideA / DEG] });
  hopShapes.push({ box: [HOP.top / 2 + wallT, HOP.h / 2 / Math.cos(frontA), wallT / 2], at: [0, HOP.h / 2, (HOP.out + HOP.depth) / 2 + wallT / 2 / Math.cos(frontA)], rotate: [frontA / DEG, 0, 0] });
  // a short spout below the outlet
  for (const sx of [1, -1]) hopShapes.push({ box: [wallT / 2, 0.01, HOP.out / 2 + wallT], at: [sx * (HOP.out / 2 + wallT / 2), -0.01, HOP.out / 2] });
  hopShapes.push({ box: [HOP.out / 2 + wallT, 0.01, wallT / 2], at: [0, -0.01, -wallT / 2] }, { box: [HOP.out / 2 + wallT, 0.01, wallT / 2], at: [0, -0.01, HOP.out + wallT / 2] });
  // (its rim: a rolled copper bead round the mouth, front and back and down the sides' top edges)
  const rimY = HOP.h + 0.0015, rimR = 0.0025, xt = HOP.top / 2 + wallT, zt = HOP.depth + wallT;
  const rimDraw = [{ tube: { points: [[-xt, rimY, -wallT / 2], [xt, rimY, -wallT / 2], [xt, rimY, zt], [-xt, rimY, zt], [-xt, rimY, -wallT / 2]].map(v5), radius: rimR, smooth: false }, segments: 4, radial: 8, look: 'copper' }];
  bodies.push({ name: 'hopper', kind: 'fixed', material: 'copper', at: [HOP.x, HOP.outY, HOP.zb], draw: [...hopShapes.map(sh => ({ ...sh, look: 'copper' })), ...rimDraw], look: { kind: 'hopper', ...HOP } });
  bodies.push({ name: 'hop_gate', kind: 'kinematic', material: 'brass', at: [HOP.x, HOP.outY - 0.02 - 0.004, HOP.zb + HOP.out / 2], shapes: [{ box: [0.022, 0.004, 0.022] }], look: { kind: 'gate' } });
  rules.push({ name: 'gate', when: { angle: ['balance', '<', -10] }, do: [{ move: { body: 'hop_gate', by: [0.05, 0, 0], seconds: 0.18, ease: 'linear' } }, { start: 'sand' }] });
  stages.push({ name: 'balance', title: 'The balance', caption: 'The cup outweighs the brass weight; the beam tips and pulls the pin from the hopper\'s gate.', solver: 'machine: a beam on a pivot, pans hanging level', when: { angle: ['balance', '<', -2] }, done: { rule: 'gate' }, window: [10, 70], focus: { points: [[BAL.x - BAL.half, BAL.y, BAL.z], [BAL.x + BAL.half, BAL.y, BAL.z]] } });

  // ---- 19-20. sand runs into the bucket, which sinks on its rope, turning the drum of the gear train
  // (the bucket hangs right under the spout, so the stream lands in its middle; its rope rises behind the hopper's back plate
  // from a hanger on its back rim, so the bucket is kept level (it would swing, not tip, on a real hanger) and does not spin)
  const BKT = { r: 0.046, h: 0.11, t: 0.003, floor: 0.004 }, bktAt = [HOP.x, HOP.outY - 0.16, HOP.zb + HOP.out / 2], ropeZ = HOP.zb - wallT - 0.008;
  // (a real rope resists twisting; this one is a line, so the bucket would spin freely under the falling sand: it may tilt, not spin)
  const bR = BKT.r, bT = BKT.t, bH = BKT.h, hookL = [0, bH + 0.06, ropeZ - bktAt[2]], strapA = [0, bH, -(bR + bT)], strapLen = Math.hypot(hookL[1] - strapA[1], hookL[2] - strapA[2]);
  // (it rides between two brass guide rods, so it goes straight up and down on its rope instead of swinging into the hopper)
  const guideX = bR + bT + 0.008, guideTop = HOP.outY - 0.03, guideH = guideTop - Y;
  bodies.push({ name: 'bucket_guide', kind: 'fixed', material: 'brass', at: [bktAt[0], Y + guideH / 2, bktAt[2]], draw: [
    ...[-1, 1].map(sx => ({ cylinder: [guideH / 2, 0.0025], segments: 10, at: v5([sx * guideX, 0, 0]), look: 'brass' })),
    ...[-1, 1].map(sx => ({ cylinder: [0.004, 0.012, 0.014], segments: 16, at: v5([sx * guideX, -guideH / 2 + 0.004, 0]), look: 'brass' }))], look: { kind: 'guide' } });
  bodies.push({ name: 'bucket', material: 'copper', at: v5(bktAt), rotations: [false, false, false], translations: [false, true, false], mass: 0.073, draw: [
    { lathe: { profile: [[0, -BKT.floor], [bR + bT - 0.001, -BKT.floor], [bR + bT, -BKT.floor + 0.001], [bR + bT, bH - 0.002], [bR + bT + 0.0015, bH], [bR + bT + 0.002, bH + 0.0025], [bR + bT, bH + 0.004], [bR + 0.0008, bH + 0.0025], [bR, bH], [bR, 0.001], [bR - 0.001, 0], [0, 0]].map(p => p.map(r5)) }, segments: 40, look: 'copper' },
    { box: [0.004, strapLen / 2, 0.00125], at: v5([0, (strapA[1] + hookL[1]) / 2, (strapA[2] + hookL[2]) / 2]), quat: xyz(Math.atan2(hookL[2] - strapA[2], hookL[1] - strapA[1]), 0, 0), material: 'iron', look: 'iron' },
    { torus: [0.005, 0.0015], segments: 12, radial: 6, at: v5([0, hookL[1] + 0.004, hookL[2]]), material: 'iron', look: 'iron' },
    ...[-1, 1].map(sx => ({ torus: [0.0045, 0.0012], segments: 12, radial: 6, at: v5([sx * (bR + bT + 0.008), bH * 0.5, 0]), rotate: [90, 0, 0], look: 'brass' })),
    ...[-1, 1].map(sx => ({ box: [0.0025, 0.0015, 0.0015], at: v5([sx * (bR + bT + 0.0018), bH * 0.5, 0]), look: 'brass' }))], look: { kind: 'bucket', ...BKT, hook: hookL } });
  const GB = { x: HOP.x - 0.2, y: 1.45, z: -0.41 };
  const drumR = 0.02, gA = 0.05, gB = 0.025, gC = 0.045, gD = 0.025;
  const axle1 = [GB.x, GB.y, GB.z], axle2 = [GB.x - (gA + gB), GB.y, GB.z], axle3 = [axle2[0] - (gC + gD) * Math.cos(25 * DEG), GB.y + (gC + gD) * Math.sin(25 * DEG), GB.z];
  const disc = (r: number, z: number, th = 0.003) => ({ cylinder: [th, r - 0.004], at: [0, 0, z], rotate: [90, 0, 0], material: 'brass' });
  // (spur wheels with their teeth and spokes, colliding as their hulls: wheels in mesh are joined, the gear constraint turns them)
  const gear = (r: number, teeth: number, z: number, thick: number, mass: number) => { const o = gearOutline(r, teeth); return { extrude: { outline: o.outline, holes: o.holes, depth: thick }, at: [0, 0, z], collide: 'hull', mass, material: 'brass', look: 'brass' }; };
  const axle = (half: number, r: number, z: number) => ({ cylinder: [half, r], segments: 10, at: [0, 0, z], rotate: [90, 0, 0], material: 'steel', look: 'steel', mass: 0.002 });
  bodies.push({ name: 'drum', material: 'oak', at: axle1, draw: [{ cylinder: [0.02, drumR], segments: 28, at: [0, 0, 0.03], rotate: [90, 0, 0], mass: 0.04, look: 'oak-z' }, ...[0.01, 0.05].map(z => ({ cylinder: [0.0015, drumR + 0.006], segments: 28, at: [0, 0, z], rotate: [90, 0, 0], mass: 0.002, look: 'oak-z' })), gear(gA, 40, 0.005, 0.005, 0.05), axle(0.04, 0.004, 0.02)], look: { kind: 'drum', drumR, gear: gA, teeth: 40 } });
  bodies.push({ name: 'gearB', material: 'brass', at: axle2, draw: [gear(gB, 20, 0.005, 0.006, 0.015), gear(gC, 36, -0.01, 0.005, 0.04), axle(0.02, 0.004, 0)], look: { kind: 'gear2', r1: gB, t1: 20, r2: gC, t2: 36 } });
  bodies.push({ name: 'gearD', material: 'brass', at: v5(axle3), draw: [gear(gD, 20, -0.01, 0.006, 0.015), { cylinder: [0.012, 0.011], segments: 20, at: [0, 0, 0.012], rotate: [90, 0, 0], material: 'oak', mass: 0.008, look: 'oak-z' }, ...[-1, 1].map(sx => ({ box: [0.015, 0.006, 0.0004], at: [sx * 0.02, 0, 0.03], mass: 0.0005, look: 'brass' })), axle(0.025, 0.003, 0.01)], look: { kind: 'gear1', r: gD, teeth: 20, drumR: 0.011 } });
  bodies.push({ name: 'gearboard', kind: 'fixed', material: 'oak', at: [axle2[0], GB.y + 0.02, GB.z - 0.02], shapes: [{ box: [0.16, 0.12, 0.006] }], look: { kind: 'board' } });
  joints.push({ name: 'axle1', kind: 'hinge', a: 'drum', axis: [0, 0, 1], friction: 0.026 });
  joints.push({ name: 'axle2', kind: 'hinge', a: 'gearB', axis: [0, 0, 1], friction: 0.001 });
  joints.push({ name: 'axle3', kind: 'hinge', a: 'gearD', axis: [0, 0, 1], damping: 0.0004 });
  gears.push({ name: 'mesh1', a: 'drum', b: 'gearB', ratio: -gA / gB }, { name: 'mesh2', a: 'gearB', b: 'gearD', ratio: -gC / gD });
  const pul1 = [bktAt[0], 1.66, ropeZ], pul2 = [axle1[0] + drumR, 1.66, ropeZ];
  const wheelR = 0.012, w1 = sheaveAt([bktAt[0], bktAt[1], ropeZ], pul1, pul2, wheelR), w2 = sheaveAt(pul1, pul2, [axle1[0] + drumR, axle1[1], ropeZ], wheelR);
  ropes.push({ name: 'bucket_rope', ends: [{ body: 'bucket', at: v5([bktAt[0], bktAt[1] + BKT.h + 0.06, ropeZ]) }, { drum: 'drum', radius: drumR, axis: [0, 0, 1], wrap: -1 }], over: [v5(pul1), v5(pul2)], look: { kind: 'cord' } });
  // the sand in the hopper: slabs one cell deep, each inside the funnel's section at its foot (a particle seeded inside a wall
  // would stay stuck there)
  const hopFill: any[] = [], fHalf = (y: number) => HOP.out / 2 + (HOP.top - HOP.out) / 2 * y / HOP.h, fFront = (y: number) => HOP.out + (HOP.depth - HOP.out) * y / HOP.h;
  for (let y0 = 0.008; y0 < 0.083 - 1e-9; y0 += 0.006) hopFill.push({ body: 'hopper', box: [[-(fHalf(y0) - 0.0025), y0, 0.003], [fHalf(y0) - 0.0025, Math.min(0.083, y0 + 0.006), fFront(y0) - 0.0025]] });
  sands.push({ name: 'sand', min: v5([HOP.x - 0.08, BENCH_Y - 0.02, HOP.zb - 0.07]), floor: BENCH_Y, max: v5([HOP.x + 0.08, HOP.outY + HOP.h + 0.02, HOP.zb + HOP.depth + 0.03]), dx: 0.006, seconds: 7, density: 1550, grainFriction: 1.0, cache: { fps: 30 },
    fill: hopFill, walls: ['hopper', 'hop_gate', 'bucket'],
    // where the sand belongs: in the hopper, falling straight down from its spout, or in the bucket (a cell into a wall at most)
    keep: [{ body: 'hopper', box: [[-HOP.top / 2 - 0.006, -0.026, -0.006], [HOP.top / 2 + 0.006, HOP.h + 0.02, HOP.depth + 0.006]] },
      { box: [v5([HOP.x - HOP.out / 2 - 0.012, BENCH_Y, HOP.zb - 0.012]), v5([HOP.x + HOP.out / 2 + 0.012, HOP.outY, HOP.zb + HOP.out + 0.012])] },
      { body: 'bucket', cyl: { r: [BKT.r + 0.006, BKT.r + 0.006], y: [-0.006, BKT.h + 0.03] } }],
    measures: [{ name: 'bucket_kg', body: 'bucket', box: [[-BKT.r, 0, -BKT.r], [BKT.r, BKT.h + 0.02, BKT.r]] }], standin: [{ load: { body: 'bucket', mass: 0.3, over: 1.5, at: [bktAt[0], bktAt[1] + 0.01, bktAt[2]] } }, { measure: ['bucket_kg', 0.3, 1.5] }] });
  stages.push({ name: 'sand', title: 'Sand', caption: 'Sand runs from the hopper into the bucket.', solver: 'mpm (GPU, the material point method): sand, the hopper, gate and bucket as moving solids, both ways', when: { started: 'sand' }, done: { measure: ['bucket_kg', '>', 0.08] }, window: [10, 80], focus: { points: [[HOP.x, HOP.outY + 0.05, HOP.zb + 0.04], [bktAt[0], bktAt[1], bktAt[2]]] } });
  stages.push({ name: 'bucket', title: 'The bucket', caption: 'Heavy with sand, the bucket sinks on its rope.', solver: 'machine: a rope over two pulleys onto a drum', when: { moved: ['bucket', 0.02] }, done: { moved: ['bucket', 0.12] }, window: [10, 90], focus: { part: 'bucket' } });
  measures.push({ name: 'train_turns', kind: 'turns', of: 'axle3' });
  stages.push({ name: 'gears', title: 'The gear train', caption: 'The rope turns the drum, and a train of brass gears with a fly to govern it.', solver: 'machine: gears (ratios held each step), a fly (viscous damping)', when: { measure: ['train_turns', '>', 1] }, done: { measure: ['train_turns', '>', 4] }, window: [10, 95], focus: { points: [axle1, axle3] } });

  // ---- 21. the curtain: rings on a rod over the window; the cord from the last gear's drum draws the leading ring along
  const ROD = { y: WINDOW.y[1] + 0.04, z: WALL_Z + 0.035, x0: WINDOW.x[0] - 0.03, x1: WINDOW.x[1] + 0.05 }, nRings = 8, ringSp = (ROD.x1 - ROD.x0 - 0.06) / (nRings - 1);
  const curtainH = ROD.y - WINDOW.y[0] + 0.02;
  for (let k = 0; k < nRings; k++) {
    const x = ROD.x0 + 0.01 + k * ringSp;
    // (a brass ring round the rod, clear of it, and an eye below that the curtain hangs from)
    bodies.push({ name: `ring${k}`, material: 'brass', at: v5([x, ROD.y, ROD.z]), mass: 0.04, draw: [{ torus: [0.009, 0.0015], segments: 16, radial: 6, at: [0, 0.02, 0], rotate: [0, 90, 0], look: 'brass' }, { cylinder: [0.006, 0.0012], segments: 6, at: [0, 0.0055, 0], look: 'brass' }, { sphere: 0.0025, segments: 8, at: [0, -0.001, 0], look: 'brass' }], canSleep: false, look: { kind: 'ring' } });
    // (the cord draws the leading ring, which pushes the others along as the curtain gathers; the cloth's own pull on the
    // rings is left out (couple: 0): they ride on the rod. Drawn back, they gather side by side at the rod's far end)
    joints.push({ name: `ring${k}_slide`, kind: 'slider', a: `ring${k}`, axis: [1, 0, 0], limits: [-0.005, r5(ROD.x1 - 0.01 - (nRings - 1 - k) * 0.0045 - x)], friction: 0.01 });
  }
  bodies.push({ name: 'rod', kind: 'fixed', material: 'brass', at: [(ROD.x0 + ROD.x1) / 2, ROD.y + 0.02, ROD.z], shapes: [{ capsule: [(ROD.x1 - ROD.x0) / 2, 0.005], rotate: [0, 0, 90] }], look: { kind: 'rod' } });
  cloths.push({ name: 'curtain', size: [ROD.x1 - ROD.x0 - 0.04, curtainH], cells: [42, 22], pleats: { depth: 0.012, width: ringSp / 2 }, at: v5([ROD.x0 + 0.01, ROD.y - 0.012, ROD.z + 0.01]), density: 0.25, bend: 0.03, drag: 0.4, damping: 1.2, substeps: 14, couple: 0,
    pins: Array.from({ length: nRings }, (_, k) => ({ near: [ROD.x0 + 0.01 + k * ringSp, ROD.y - 0.012, ROD.z + 0.01], radius: ringSp * 0.3, body: `ring${k}` })), wind: { breeze: [0.0, 0, 0.05], gust: 0.4 } });
  const pul3 = [ROD.x1 + 0.03, ROD.y, ROD.z], w3 = sheaveAt([ROD.x0, ROD.y, ROD.z], pul3, [axle3[0], axle3[1], ROD.z], 0.01);
  bodies.push({ name: 'wheels', kind: 'fixed', material: 'brass', at: [0, 0, 0], draw: [...sheaveOnWall(w1.centre, wheelR, WALL_Z), ...sheaveOnWall(w2.centre, wheelR, WALL_Z), ...sheaveOnWall(w3.centre, 0.01, WALL_Z)], look: { kind: 'wheel' } });
  ropes.push({ name: 'curtain_cord', ends: [{ body: 'ring0', at: v5([ROD.x0 + 0.01, ROD.y, ROD.z]) }, { drum: 'gearD', radius: 0.011, axis: [0, 0, 1], wrap: 1 }], over: [v5(pul3)], look: { kind: 'cord' } });
  measures.push({ name: 'curtain_edge', kind: 'x', of: 'ring0' });
  stages.push({ name: 'curtain', title: 'The curtain', caption: 'The train winds a cord that draws the curtain, and the sunrise comes in.', solver: 'cloth on sliding rings, gathering as it is drawn', when: { moved: ['ring0', 0.13] }, done: { moved: ['ring0', 0.3] }, window: [10, 110], focus: { points: [[WINDOW.x[0], WINDOW.y[0], WALL_Z], [WINDOW.x[1], WINDOW.y[1], WALL_Z]] } });

  // ---- 22-23. the burning glass: the low sun through the window, through a lens on a stand, onto the thread that holds the
  // tea urn's tap lever shut
  const SUN = SUN_DIR;
  const URN = { x: -0.3, z: -0.24, r: 0.07, h: 0.16, y0: Y + 0.11 }, tapAt = [URN.x, URN.y0 + 0.02, URN.z + URN.r + 0.01];
  const LEV = { len: 0.065 };
  // (drawn as it collides: the turned copper body and lid, its handles, three legs and the spirit lamp under it, the tap)
  const urnDraw: any[] = [
    { lathe: { profile: [[0, 0], [URN.r * 0.7, 0], [URN.r * 0.95, 0.01], [URN.r, 0.03], [URN.r * 1.02, URN.h * 0.6], [URN.r * 0.92, URN.h * 0.9], [URN.r * 0.7, URN.h], [URN.r * 0.5, URN.h + 0.012], [URN.r * 0.52, URN.h + 0.016], [0.012, URN.h + 0.03], [0.007, URN.h + 0.045], [0, URN.h + 0.05]] }, segments: 40, colliderSegments: 12, fit: 0.003, material: 'copper', look: 'copper' },
    { lathe: { profile: [[0, -0.11], [0.03, -0.11], [0.032, -0.09], [0.012, -0.075], [0.012, -0.07], [0, -0.07]] }, segments: 24, material: 'brass', look: 'brass' },
    { cylinder: [0.015, 0.004, 0.005], segments: 10, at: [0, 0.02, URN.r + 0.012], quat: eulerXYZ(Math.PI / 2, 0, 0), material: 'brass', look: 'brass' },
    { cylinder: [0.008, 0.0035, 0.003], segments: 10, at: [0, 0.012, URN.r + 0.026], material: 'brass', look: 'brass' },
  ];
  for (const sx of [-1, 1]) urnDraw.push({ torus: [0.025, 0.003, Math.PI], segments: 12, radial: 8, at: [sx * (URN.r + 0.005), URN.h * 0.75, 0], quat: eulerXYZ(0, sx > 0 ? 0 : Math.PI, Math.PI / 2), material: 'brass', look: 'brass' });
  for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + 0.5; urnDraw.push({ cylinder: [0.0575, 0.003], segments: 8, at: v5([Math.cos(a) * URN.r * 0.8, -0.055, Math.sin(a) * URN.r * 0.8]), quat: eulerXYZ(Math.sin(a) * 0.15, 0, -Math.cos(a) * 0.15), material: 'brass', look: 'brass' }); }
  bodies.push({ name: 'urn', kind: 'fixed', material: 'copper', at: [URN.x, URN.y0, URN.z], draw: urnDraw, look: { kind: 'urn', ...URN, tap: tapAt } });
  const LEAN = 12, cl = Math.cos(LEAN * DEG), sl = Math.sin(LEAN * DEG);
  bodies.push({ name: 'tap_lever', material: 'brass', at: v5([tapAt[0], tapAt[1] + LEV.len / 2 * cl, tapAt[2] + 0.012 + LEV.len / 2 * sl]), rotate: [LEAN, 0, 0], mass: 0.0381, draw: [{ cylinder: [LEV.len / 2, 0.0025], segments: 8, look: 'brass' }, { sphere: 0.008, segments: 16, at: [0, LEV.len / 2, 0], look: 'ebony' }], look: { kind: 'tap_lever', len: LEV.len } });
  joints.push({ name: 'tap', kind: 'hinge', a: 'tap_lever', at: v5([tapAt[0], tapAt[1], tapAt[2] + 0.012]), axis: [1, 0, 0], limits: [-1, 95], friction: 0.0005 });
  // the thread from the lever's knob back to a hook on the wall, at a slant; the lens focuses on its middle
  const knob = [tapAt[0], tapAt[1] + LEV.len * cl, tapAt[2] + 0.012 + LEV.len * sl], threadHook = [URN.x + 0.26, knob[1] + 0.06, URN.z + 0.04];
  const focus = [(knob[0] + threadHook[0]) / 2, (knob[1] + threadHook[1]) / 2, (knob[2] + threadHook[2]) / 2], FL = 0.16;
  const lensAt = [focus[0] - SUN[0] * FL, focus[1] - SUN[1] * FL, focus[2] - SUN[2] * FL];
  // (the stand, its foot, and the lens in its brass ring on a short arm: drawn as they collide)
  const standAt = [lensAt[0], Y + (lensAt[1] - 0.045 - Y) / 2, lensAt[2]], standH = lensAt[1] - 0.045 - Y, LR = 0.042;
  const qLens = (() => { const d = SUN, y = [0, 1, 0], c = d[1], ax = [-d[2], 0, d[0]], sn = Math.hypot(...ax); const ang = Math.atan2(sn, c); return [ax[0] / sn * Math.sin(ang / 2), 0, ax[2] / sn * Math.sin(ang / 2), Math.cos(ang / 2)]; })();
  const inLens = (v: number[]) => v5([lensAt[0] - standAt[0] + qrotL(qLens, v)[0], lensAt[1] - standAt[1] + qrotL(qLens, v)[1], lensAt[2] - standAt[2] + qrotL(qLens, v)[2]]);
  bodies.push({ name: 'lens_stand', kind: 'fixed', material: 'brass', at: v5(standAt), draw: [
    { cylinder: [standH / 2 + 0.02, 0.0035], segments: 10, at: [0, 0.02, 0], material: 'brass', look: 'brass' },
    { cylinder: [0.004, 0.03, 0.034], segments: 24, at: [0, -standH / 2 + 0.004, 0], material: 'brass', look: 'brass' },
    { sphere: LR * 1.6, theta: [0, 0.66], segments: 32, rings: 12, at: inLens([0, -LR * 1.6 * 0.79, 0]), quat: qLens.map(r5), material: 'glass', look: 'lensglass' },
    { sphere: LR * 1.6, theta: [0, 0.66], segments: 32, rings: 12, at: inLens([0, LR * 1.6 * 0.79, 0]), quat: qmulL(qLens, qx3(Math.PI)).map(r5), material: 'glass', look: 'lensglass' },
    { torus: [LR + 0.002, 0.0035], segments: 40, radial: 10, at: inLens([0, 0, 0]), quat: qmulL(qLens, qx3(Math.PI / 2)).map(r5), material: 'brass', look: 'brass' },
  ], look: { kind: 'lens', at: lensAt, dir: SUN, r: LR } });
  bodies.push({ name: 'thread_post', kind: 'fixed', material: 'oak', at: [threadHook[0], Y + (threadHook[1] - Y) / 2, threadHook[2] - 0.006], shapes: [{ box: [0.006, (threadHook[1] - Y) / 2, 0.006] }], look: { kind: 'post' } });
  ropes.push({ name: 'thread', ends: [{ world: threadHook }, { body: 'tap_lever', at: v5(knob) }], look: { kind: 'string' } });
  fuses.push({ name: 'thread', rope: 'thread', at: v5(focus), diameter: 0.001, material: 'cotton' });
  // the sun's spot: 800 W/m^2 of low sun on a 84 mm lens (5.5 mW per cm^2... 4.4 W) into a spot 1.6 mm across
  const lensArea = Math.PI * 0.042 ** 2, spotR = 0.0008;
  heat.push({ name: 'sun', kind: 'flux', at: v5(focus), flux: 800 * 0.9 * lensArea / (Math.PI * spotR ** 2), radius: spotR * 1.6, on: false });
  // the lens sees the sun through the window where the line back from it meets the glass: the curtain's edge passes that
  const tWin = (lensAt[2] - WALL_Z) / SUN[2], sunX = lensAt[0] - SUN[0] * tWin;
  rules.push({ name: 'sunlight', when: { measure: ['curtain_edge', '>', sunX + 0.05] }, do: [{ heat: 'sun', on: true }] });
  stages.push({ name: 'lens', title: 'The burning glass', caption: 'The sun reaches a burning glass, which focuses it on the thread holding the urn\'s tap shut.', solver: 'machine: a fuse lit by focused sunlight (lens area over spot area)', when: { rule: 'sunlight' }, done: { fuse: ['thread', 'parted'] }, window: [10, 120], focus: { points: [lensAt, focus] }, slow: 0.7 });

  // ---- 24-25. the tap opens: hot water runs from the urn into the teacup on the little scale below
  const SC = { x: URN.x, y: Y + 0.03, z: tapAt[2] + 0.025 };
  // the teacup: drawn as a tapered cup (inside 25 mm across the floor to 37 mm at the rim), its colliders the same cone 4 mm
  // inside the drawn one (what the water presses a little into stays inside the china), the floor 4 mm above the drawn floor
  const TC = { floor: 0.011, rim: 0.062, rb: 0.028, rt: 0.041, t: 0.0035 }, TCc = { y0: TC.floor + 0.004, rb: TC.rb - 0.004, rt: TC.rt - 0.004, t: 0.008 };
  const cupShapes = taperVessel(TCc.rb, TCc.rt, TC.rim - TCc.y0, TCc.t, 10, 'ceramic', 0.06).map(sh => ({ ...sh, at: [sh.at[0], sh.at[1] + TCc.y0, sh.at[2]] }));
  const cIn = (y: number) => TCc.rb + (TCc.rt - TCc.rb) * (y - TCc.y0) / (TC.rim - TCc.y0), cupO = TCc.t;
  void cupShapes;
  bodies.push({ name: 'scale', material: 'brass', at: [SC.x, SC.y, SC.z], draw: [
    { roundBox: [0.055, 0.003, 0.045, 0.002], mass: 0.06, look: 'brass' },
    { lathe: { profile: [[0, 0.003], [0.024, 0.003], [0.026, 0.006], [0.03, 0.006], [0.031, 0.0075], [0.023, 0.008], [0, 0.0055]] }, segments: 40, material: 'ceramic', mass: 0.006, look: 'ceramic' },
    { lathe: { profile: [[0, 0.0062], [0.021, 0.0062], [0.023, 0.0078], [TCc.rb + cupO, TCc.y0 - cupO], [cIn(TC.rim * 0.75) + cupO, TC.rim * 0.75], [TCc.rt + cupO, TC.rim - 0.0012], [TCc.rt + cupO * 0.6, TC.rim + 0.0012], [TCc.rt + 0.001, TC.rim + 0.0008], [TCc.rt, TC.rim - 0.001], [cIn(TCc.y0 + 0.004) + 0.0005, TCc.y0 + 0.004], [TCc.rb - 0.002, TCc.y0], [0, TCc.y0]].map(p => p.map(r5)) }, segments: 48, material: 'ceramic', mass: 0.06, look: 'ceramic' },
    { torus: [0.012, 0.0028], segments: 16, radial: 8, at: v5([cIn(TC.rim * 0.6) + cupO + 0.0105, TC.rim * 0.6, 0]), material: 'ceramic', mass: 0.002, look: 'ceramic' },
    // (a teabag lying in the cup, its string over the rim to a paper tag: what the tea steeps from; drawn only)
    { roundBox: [0.012, 0.002, 0.01, 0.0015], at: v5([0.004, TCc.y0 + 0.0025, 0.003]), quat: xyz(0, 0.5, 0.06), look: 'teabag', collide: false },
    { tube: { points: [[0.006, TCc.y0 + 0.004, 0.004], [0.016, TC.rim * 0.7, 0.012], [TCc.rt - 0.001, TC.rim + 0.0015, 0.016], [TCc.rt + cupO + 0.002, TC.rim - 0.004, 0.017], [TCc.rt + cupO + 0.003, TC.rim - 0.016, 0.017]].map(v5), radius: 0.0004 }, segments: 24, radial: 4, look: 'string', collide: false },
    { box: [0.0005, 0.007, 0.006], at: v5([TCc.rt + cupO + 0.0035, TC.rim - 0.022, 0.017]), look: 'tag', collide: false },
    { cylinder: [0.008, 0.014], segments: 20, at: [-0.12, 0.004, 0], mass: 0.124, look: 'brass' },
    { box: [0.0375, 0.002, 0.004], at: [-0.085, 0, 0], mass: 0.002, look: 'brass' }], look: { kind: 'scale', cup: TC } });
  bodies.push({ name: 'scale_base', kind: 'fixed', material: 'oak', at: [SC.x - 0.045, Y + 0.012, SC.z], shapes: [{ box: [0.01, 0.012, 0.03] }], look: { kind: 'stand' } });
  // (it tips once the cup is nearly full, slowly (a dashpot), to a stop at 6 degrees: the tea leans, it does not slop out)
  joints.push({ name: 'scale_pivot', kind: 'hinge', a: 'scale', at: [SC.x - 0.045, SC.y, SC.z], axis: [0, 0, 1], limits: [-6, 0.5], friction: 0.001, damping: 0.03 });
  const spout = [URN.x, URN.y0 + 0.012 - 0.008 - 0.0025, URN.z + URN.r + 0.026];
  // where the tea belongs: in the cup (a cell into its walls at most) or on its way down from the spout
  const teaKeep = [{ body: 'scale', cyl: { r: [TCc.rb + 0.005, TCc.rt + 0.006], y: [TCc.y0 - 0.005, TC.rim + 0.03] } },
    { box: [v5([spout[0] - 0.012, SC.y + TC.rim - 0.01, spout[2] - 0.012]), v5([spout[0] + 0.012, spout[1] + 0.01, spout[2] + 0.025])] }];
  liquids.push({ name: 'tea', min: v5([SC.x - 0.07, Y + 0.0, SC.z - 0.06]), max: v5([SC.x + 0.07, spout[1] + 0.02, SC.z + 0.06]), dx: 0.004, seconds: 4.5, cache: { fps: 30 },
    jets: [{ at: v5(spout), dir: [0, -1, 0.15], radius: 0.0032, head: { volume: 0.000095, area: Math.PI * URN.r ** 2, height: 0.1 } }], walls: ['scale'], keep: teaKeep,
    measures: [{ name: 'teacup_litres', body: 'scale', box: [[-TC.rt - 0.004, TCc.y0 - 0.004, -TC.rt - 0.004], [TC.rt + 0.004, TC.rim + 0.01, TC.rt + 0.004]], weigh: true }], standin: [{ load: { body: 'scale', mass: 0.1, over: 3, at: [SC.x, SC.y + 0.02, SC.z] } }, { measure: ['teacup_litres', 0.1, 3] }] });
  rules.push({ name: 'tap_open', when: { angle: ['tap', '>', 40] }, do: [{ start: 'tea' }] });
  stages.push({ name: 'tap', title: 'The tap', caption: 'The thread parts, the tap lever drops, and the urn\'s tap opens.', solver: 'machine: a hinge, gravity', when: { fuse: ['thread', 'parted'] }, done: { rule: 'tap_open' }, window: [10, 125], focus: { points: [tapAt, knob] } });
  stages.push({ name: 'tea', title: 'Tea', caption: 'Hot water runs into the teacup.', solver: 'liquid (GPU) from a jet at the speed the urn\'s head gives (Torricelli)', when: { started: 'tea' }, done: { measure: ['teacup_litres', '>', 0.08] }, window: [10, 135], focus: { points: [spout, [SC.x, SC.y + 0.03, SC.z]] }, slow: 0.6 });

  // ---- 26-28. the full cup sinks the scale, which lets the flag's weight fall: the pennant runs up its mast and rings
  // the bell at the top; confetti
  const MAST = { x: -0.62, z: -0.3, y0: Y, y1: Y + 0.62 };
  // (the mast, its turned foot, and at the top a crosshead with two sheaves the halyard runs over, in front of the mast)
  const MH = (MAST.y1 - MAST.y0) / 2, HZ = 0.012, sheaveR = 0.006;
  bodies.push({ name: 'mast', kind: 'fixed', material: 'brass', at: [MAST.x, (MAST.y0 + MAST.y1) / 2, MAST.z], draw: [
    { cylinder: [MH, 0.005], segments: 12, look: 'brass' },
    { cylinder: [0.006, 0.04, 0.045], segments: 28, at: [0, -MH + 0.006, 0], material: 'oak', look: 'oak-x' },
    { box: [0.024, 0.003, 0.002], at: v5([-0.0175, MH + 0.006, HZ - 0.005]), look: 'brass' },
    { box: [0.003, 0.004, 0.0035], at: v5([0, MH + 0.003, 0.004]), look: 'brass' },
    ...[0, -0.035].map(x => ({ cylinder: [0.002, sheaveR], segments: 16, at: v5([x, MH + 0.012 - sheaveR, HZ]), rotate: [90, 0, 0], look: 'brass' }))], look: { kind: 'mast', ...MAST } });
  const carY = MAST.y0 + 0.16;
  // (a sleeve round the mast to look at; its collider rides beside the mast, never in it)
  bodies.push({ name: 'carriage', material: 'brass', at: [MAST.x, carY, MAST.z], mass: 0.0392, draw: [
    { cylinder: [0.018, 0.009], open: true, thickness: 0.0015, segments: 16, look: 'brass' },
    { box: [0.004, 0.018, 0.004], at: [0.012, 0, 0], look: 'brass' },
    { cylinder: [0.05, 0.0015], segments: 8, at: [0.012, -0.034, 0], look: 'deck' },
    ...[0.014, -0.034, -0.08].map(y => ({ torus: [0.003, 0.0007], segments: 10, radial: 5, at: v5([0.012, y, 0]), rotate: [90, 0, 0], look: 'brass' })),
    { sphere: 0.0028, segments: 8, at: [0, 0.018, 0.0105], look: 'brass' }], look: { kind: 'carriage' } });
  joints.push({ name: 'carriage_slide', kind: 'slider', a: 'carriage', axis: [0, 1, 0], limits: [-0.01, MAST.y1 - carY - 0.04], friction: 0.08 });
  // (clipped to the carriage all along its hoist, so it cannot twist round the mast; the breeze from the window carries it
  // out into the room, away from the bell)
  cloths.push({ name: 'pennant', size: [0.16, 0.1], cells: [16, 10], at: v5([MAST.x + 0.012, carY + 0.016, MAST.z]), rotate: [0, -60, 0], density: 0.18, bend: 0.01, drag: 0.6, damping: 0.6, substeps: 16, couple: 0.3, thickness: 0.0015,
    pins: [{ points: Array.from({ length: 11 }, (_, j) => [0, j]), body: 'carriage' }], wind: { breeze: [0.05, 0.0, 0.45], gust: 0.5 } });
  const FW = { at: [MAST.x - 0.035, MAST.y1 - 0.08, MAST.z + HZ] };
  bodies.push({ name: 'flag_weight', kind: 'fixed', material: 'iron', at: v5(FW.at), mass: 0.1773, draw: [{ lathe: { profile: weightProfile(0.014, 0.02) }, segments: 24, look: 'iron' }, { torus: [0.004, 0.001], segments: 12, radial: 6, at: [0, 0.027, 0], look: 'iron' }], look: { kind: 'weight' } });
  ropes.push({ name: 'halyard', ends: [{ body: 'carriage', at: [MAST.x, carY + 0.018, MAST.z + HZ] }, { body: 'flag_weight', at: v5([FW.at[0], FW.at[1] + 0.027, FW.at[2]]) }], over: [[MAST.x, MAST.y1 + 0.012, MAST.z + HZ], [MAST.x - 0.035, MAST.y1 + 0.012, MAST.z + HZ]], look: { kind: 'cord' } });
  bodies.push({ name: 'bell', kind: 'fixed', material: 'brass', at: [MAST.x + 0.033, MAST.y1 - 0.01, MAST.z], draw: [{ lathe: { profile: bellProfile }, segments: 40, look: 'brass' }, { sphere: 0.004, segments: 10, at: [0, -0.016, 0], look: 'iron', collide: false }], look: { kind: 'bell' } });
  rules.push({ name: 'flag_go', when: { angle: ['scale_pivot', '<', -4] }, do: [{ release: 'flag_weight' }] });
  stages.push({ name: 'scale', title: 'The scale', caption: 'The full cup sinks the little scale, which lets the flag\'s weight go.', solver: 'machine: a hinge, a counterweight', when: { measure: ['teacup_litres', '>', 0.05] }, done: { rule: 'flag_go' }, window: [10, 140], focus: { points: [[SC.x, SC.y, SC.z]] } });
  stages.push({ name: 'flag', title: 'The pennant', caption: 'The weight falls, and the pennant runs up its mast.', solver: 'machine: an Atwood machine on a halyard; cloth', when: { moved: ['carriage', 0.01] }, done: { moved: ['carriage', 0.3] }, window: [10, 150], focus: { part: 'carriage' } });
  stages.push({ name: 'bell', title: 'Tea is served', caption: 'At the top it rings the bell. Tea is served.', solver: 'contact events, a struck bell', when: { hit: ['carriage', 'bell'] }, done: { hit: ['carriage', 'bell'] }, window: [10, 155], focus: { points: [[MAST.x, MAST.y1, MAST.z]] }, payoff: true });
  measures.push({ name: 'ball_height', kind: 'height', of: 'ball' }, { name: 'ball_speed', kind: 'speed', of: 'ball' }, { name: 'seesaw_angle', kind: 'angle', of: 'seesaw_pivot' }, { name: 'bellows_angle', kind: 'angle', of: 'bellows_hinge' }, { name: 'boat_x', kind: 'x', of: 'boat' }, { name: 'boat_speed', kind: 'speed', of: 'boat' }, { name: 'trip_angle', kind: 'angle', of: 'trip_hinge' }, { name: 'shield_angle', kind: 'angle', of: 'shield_hinge' });
  const triggers = [
    { name: 'helix_top', at: v5([-0.83, H.entry[1], Z1]), box: [0.03, 0.02, 0.03] },
    { name: 'helix_bottom', at: v5([H.exit[0], H.exit[1], H.exit[2]]), box: [0.03, 0.02, 0.03] },
  ];
  // parts made to touch, which the run's interpenetration audit leaves out (and why)
  const joined = [
    { a: 'helix', b: 'rail3', why: 'the helix wires run into the end of the rail that feeds them' },
    { a: 'helix', b: 'chute', why: 'and out into the chute' },
    { a: 'drop_tube', b: 'chute_end', why: "the drop tube's strap is screwed to the end block" },
    { a: 'rail1', b: 'gate', why: 'the starting gate stands in a slot in the first rail' },
    { a: 'jug', b: 'jug_stand', why: "the jug's knuckles turn on the cradle's axle" },
    { a: 'tap_lever', b: 'urn', why: "the tap lever is hinged in the urn's tap" },
    { a: 'bucket', b: 'bucket_guide', why: 'the bucket rides its guide rods (its eyes round them)' },
    { a: 'beam', b: 'pan_r', why: "the pan's stirrup hangs on the beam's end" }, { a: 'beam', b: 'pan_l', why: "the pan's stirrup hangs on the beam's end" },
    { a: 'drum', b: 'gearB', why: 'spur wheels in mesh (the gear constraint turns them)' }, { a: 'gearB', b: 'gearD', why: 'spur wheels in mesh' },
    { a: 'drum', b: 'gearboard', why: 'its axle runs in the board' }, { a: 'gearB', b: 'gearboard', why: 'its axle runs in the board' }, { a: 'gearD', b: 'gearboard', why: 'its axle runs in the board' },
  ];
  return { bodies, joints, ropes, rules, stages, measures, triggers, gears, racks, fuses, heat, bellows, water, cloths, liquids, sands, joined };
}
