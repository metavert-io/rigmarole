// The water in the trough: a height field over its surface, run once when the page loads over the whole of the run from the
// boat's track and the bellows' motion, and played back like the rest (any time, forwards or back). Waves on it follow the
// wave equation at the speed of shallow water, damped, reflected by the trough's copper walls. The boat's hull presses the
// water down where it floats (its footprint carried along its track), so a bow wave and a wake run out from it as it sails;
// the bellows' jet ruffles the water under it with cat's-paws, as hard as the jet blows.
import * as THREE from 'three/webgpu';
import { withEnv } from './materials.js';

const rng = s => { let x = (s * 2654435761) >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; };

// createTrough({ M, T }) -> { mesh, update(t) } (null if the run has no trough)
export function createTrough({ M, T }) {
  const tb = M.bodies.find(b => b.name === 'trough'), boat = M.bodies.find(b => b.name === 'boat');
  if (!tb?.look || !boat) return null;
  const tr = tb.look, hinge = M.joints.find(j => j.name === 'bellows_hinge');
  const DX = 0.002, NX = Math.round((tr.x1 - tr.x0) / DX) + 1, NZ = Math.round(tr.w / DX) + 1;
  const hull = boat.look?.hull ?? { l: 0.07, w: 0.032 };
  // the run's span to simulate: from just before the boat moves to the end; still water before
  const t0 = Math.max(0, (M.stages.find(s => s.name === 'weight')?.t ?? 12.5) - 0.3), t1 = M.seconds, fps = 60, sub = 6, dt = 1 / (fps * sub);
  const frames = Math.max(1, Math.ceil((t1 - t0) * fps) + 1), store = new Int16Array(frames * NX * NZ), SCALE = 1e-5;   // (heights in 10 um steps)
  // the bellows' blowing: how fast the boards close (rad/s), from the top board's track; its peak scales the jet to 1
  const angle = t => { const q = T.pose('bellows_top', t).q; return 2 * Math.atan2(q[2], q[3]); };
  const nozzle = hinge ? [hinge.at[0] + 0.04, hinge.at[1] - 0.003, hinge.at[2]] : [tr.x0 - 0.02, tr.level + 0.027, tr.z];
  let peak = 1e-6; const rate = [];
  for (let f = 0; f < frames; f++) { const t = t0 + f / fps, r = Math.max(0, (angle(t + 0.004) - angle(t - 0.004)) / 0.008); rate.push(r); peak = Math.max(peak, r); }
  // ---- the run
  const c = 0.42, damp = 2.2, c2 = (c * dt / DX) ** 2;
  let h = new Float32Array(NX * NZ), hp = new Float32Array(NX * NZ), hn = new Float32Array(NX * NZ);
  const idx = (i, k) => k * NX + i, r = rng(13), noise = new Float32Array(NX * NZ);
  const draft = 0.003;
  // (the hull settled in first, so its footprint at rest sends out no waves when the recording starts)
  for (let f = -60; f < frames; f++) {
    const jet = f < 0 ? 0 : rate[f] / peak;
    for (let s = 0; s < sub; s++) {
      const t = t0 + Math.max(0, f + s / sub) / fps;
      const { p, q } = T.pose('boat', t), yaw = 2 * Math.atan2(q[1], q[3]), cy = Math.cos(yaw), sy = Math.sin(yaw);
      // (cat's-paws: a fresh pattern of gusts a few times a second)
      if (s === 0 && f % 4 === 0) for (let n = 0; n < noise.length; n++) noise[n] = r() - 0.5;
      for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) {
        const n = idx(i, k), il = i > 0 ? n - 1 : n + 1, ir = i < NX - 1 ? n + 1 : n - 1, kd = k > 0 ? n - NX : n + NX, ku = k < NZ - 1 ? n + NX : n - NX;
        const lap = h[il] + h[ir] + h[kd] + h[ku] - 4 * h[n];
        let v = (2 - damp * dt) * h[n] - (1 - damp * dt) * hp[n] + c2 * lap;
        // the jet: ruffling under it, strongest near the sail it blows on
        if (jet > 0.01) {
          const x = tr.x0 + i * DX, z = tr.z - tr.w / 2 + k * DX, sx = x - nozzle[0];
          const width = 0.012 + 0.11 * sx, across = (z - tr.z) / width, reach = Math.exp(-across * across) * Math.min(1, sx / 0.03);
          v += noise[n] * jet * jet * reach * 1.2e-7;
        }
        hn[n] = v;
      }
      // the hull: the water under it pressed down to its draft (eased, so it is a soft footprint)
      const R = Math.hypot(hull.l, hull.w) / 2 + 0.004, ia = Math.max(0, Math.floor((p[0] - R - tr.x0) / DX)), ib = Math.min(NX - 1, Math.ceil((p[0] + R - tr.x0) / DX));
      for (let k = 0; k < NZ; k++) for (let i = ia; i <= ib; i++) {
        const x = tr.x0 + i * DX - p[0], z = tr.z - tr.w / 2 + k * DX - p[2];
        const lx = x * cy - z * sy, lz = x * sy + z * cy;
        const ex = Math.max(0, Math.abs(lx) - hull.l / 2 + 0.006) / 0.006, ez = Math.max(0, Math.abs(lz) - hull.w / 2 + 0.005) / 0.005;
        const m = Math.max(0, 1 - Math.hypot(ex, ez));
        if (m > 0) { const n = idx(i, k); hn[n] += (-draft * m - hn[n]) * 0.05; }
      }
      const tmp = hp; hp = h; h = hn; hn = tmp;
    }
    if (f >= 0) { const o = f * NX * NZ; for (let n = 0; n < NX * NZ; n++) store[o + n] = Math.max(-32767, Math.min(32767, Math.round(h[n] / SCALE))); }
  }
  // ---- the surface: a grid over the trough, its heights from the frames
  const geo = new THREE.PlaneGeometry(tr.x1 - tr.x0, tr.w, NX - 1, NZ - 1).rotateX(-Math.PI / 2);
  // (water over copper, seen mostly by what it reflects: the room's light on it shows every ripple)
  const m = withEnv(new THREE.MeshPhysicalNodeMaterial({ color: 0x1e302b, roughness: 0.025, metalness: 0, transparent: true, opacity: 0.9, clearcoat: 1, clearcoatRoughness: 0.015, specularIntensity: 1 }), 2.6);
  const mesh = new THREE.Mesh(geo, m); mesh.position.set((tr.x0 + tr.x1) / 2, tr.level, tr.z); mesh.receiveShadow = true; mesh.name = 'trough_water';
  const pos = geo.attributes.position.array, cur = new Float32Array(NX * NZ);
  let lastF = -2;
  // (the normals from the heights' slopes, steepened threefold: at a toy's scale a wake is a few millimetres high and the
  // light in the attic is low, and at their true slope the ripples hardly showed in what the water reflects)
  const nrm = geo.attributes.normal.array, K = 3;
  return {
    mesh, heights: () => ({ NX, NZ, cur: Array.from(cur) }),
    update(t) {
      const fpos = (t - t0) * fps, f0 = Math.floor(fpos);
      if (f0 < 0) { if (lastF !== -1) { cur.fill(0); apply(); lastF = -1; } return; }
      const fa = Math.min(f0, frames - 1), fb = Math.min(f0 + 1, frames - 1), w = Math.min(1, Math.max(0, fpos - f0));
      if (fa === lastF && w === 0) return;
      const A = fa * NX * NZ, B = fb * NX * NZ;
      for (let n = 0; n < NX * NZ; n++) cur[n] = (store[A + n] * (1 - w) + store[B + n] * w) * SCALE;
      lastF = fa; apply();
    },
  };
  function apply() {
    for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) {
      const v = k * NX + i;   // (the plane's rows run from -z to +z after the turn)
      pos[v * 3 + 1] = cur[v];
      const gx = (cur[k * NX + Math.min(i + 1, NX - 1)] - cur[k * NX + Math.max(i - 1, 0)]) / (2 * DX), gz = (cur[Math.min(k + 1, NZ - 1) * NX + i] - cur[Math.max(k - 1, 0) * NX + i]) / (2 * DX);
      const nx = -gx * K, nz = -gz * K, l = Math.hypot(nx, 1, nz);
      nrm[v * 3] = nx / l; nrm[v * 3 + 1] = 1 / l; nrm[v * 3 + 2] = nz / l;
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.normal.needsUpdate = true;
  }
}
