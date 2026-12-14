// What a vessel holds, drawn as a liquid's level: a glossy surface, level in the world however the vessel leans, at the
// height the volume really in it reaches (counted from the run's particles, frame by frame, as they are played), meeting the
// china or the copper with a meniscus and stirred where a stream falls into it. The particles under that level are left out
// of the liquid's own surface (its mask), so a pour reads as a stream falling into a level pool, not a heap of drops.
//
// A vessel's inside is given in its part's frame: { cone: { y0, y1, r0, r1 } } (round, its radius r0 at y0 to r1 at y1: a
// teacup, a straight cup with r0 = r1) or { box: [[x, y, z], [x, y, z]] } (a jug); `wall` the same shape as drawn (the
// level is drawn out to it), `fill` the inside the particles fill (the colliders': the volume is measured in it).
import * as THREE from 'three/webgpu';
import { withEnv } from './materials.js';
import { Fn, If, Discard, float, vec2, vec3, vec4, uniform, positionWorld, cameraViewMatrix, normalize, length, sin, exp, max, min, clamp, smoothstep, mix, dot, abs, hash, floor, select, mx_noise_float } from 'three/tsl';

const rng = s => { let x = (s * 2654435761) >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; };

// the inside as a TSL test of a point in the part's frame: 1 inside (within `grow` of the wall), else 0
function insideNode(shape, lp, grow = 0) {
  if (shape.cone) {
    const { y0, y1, r0, r1 } = shape.cone, r = float(r0).add(float(r1 - r0).mul(clamp(lp.y.sub(y0).div(y1 - y0), 0, 1))).add(grow);
    return length(lp.xz).lessThan(r).and(lp.y.greaterThan(y0 - 0.0005)).and(lp.y.lessThan(y1 + 0.0005));
  }
  const [lo, hi] = shape.box;
  return lp.x.greaterThan(lo[0] - grow).and(lp.x.lessThan(hi[0] + grow)).and(lp.z.greaterThan(lo[2] - grow)).and(lp.z.lessThan(hi[2] + grow)).and(lp.y.greaterThan(lo[1])).and(lp.y.lessThan(hi[1] + 0.0005));
}
const insideJS = (shape, x, y, z) => {
  if (shape.cone) { const { y0, y1, r0, r1 } = shape.cone; if (y < y0 || y > y1) return false; return Math.hypot(x, z) <= r0 + (r1 - r0) * (y - y0) / (y1 - y0); }
  const [lo, hi] = shape.box; return x >= lo[0] && x <= hi[0] && y >= lo[1] && y <= hi[1] && z >= lo[2] && z <= hi[2];
};
const boundsOf = shape => shape.cone ? [[-Math.max(shape.cone.r0, shape.cone.r1), shape.cone.y0, -Math.max(shape.cone.r0, shape.cone.r1)], [Math.max(shape.cone.r0, shape.cone.r1), shape.cone.y1, Math.max(shape.cone.r0, shape.cone.r1)]] : shape.box;

// createVessel({ part, pose(t) -> { p, q } (the part's pose), fill, wall, kind: 'tea' | 'water', volume: (t, frameVolume) -> m^3,
//   region (its name), color }) -> { mesh, U, maskNode(W), update(t, frameState) }
export function createVessel(o) {
  const { fill, wall } = o, B = boundsOf(fill), r = rng(o.seed ?? 5);
  // jittered samples of the inside (part's frame), each an equal share of its volume: the level the volume reaches is found
  // by sorting their heights in the world, so it is right however the vessel leans
  const S = [], N = 5000, ext = B[1].map((h, c) => h - B[0][c]);
  for (let tries = 0; S.length < N * 3 && tries < N * 20; tries++) { const x = B[0][0] + r() * ext[0], y = B[0][1] + r() * ext[1], z = B[0][2] + r() * ext[2]; if (insideJS(fill, x, y, z)) S.push(x, y, z); }
  const ns = S.length / 3;
  const ys = new Float32Array(ns);
  const U = {
    level: uniform(-10), inv: uniform(new THREE.Matrix4()), steep: uniform(0), stir: uniform(0), hit: uniform(new THREE.Vector2()), t: uniform(0),
    depth: uniform(0.01), on: uniform(0),
  };
  // the surface: a horizontal sheet over the vessel, kept where it lies inside the wall as drawn
  const size = Math.hypot(ext[0], ext[1], ext[2]) * 1.2;
  const geo = new THREE.PlaneGeometry(size, size, 1, 1).rotateX(-Math.PI / 2);
  const m = withEnv(new THREE.MeshPhysicalNodeMaterial({ roughness: 0.03, metalness: 0, specularIntensity: 1 }));
  const W = positionWorld, lp = U.inv.mul(vec4(W, 1)).xyz;
  // the wall: how far in from it (m), for the meniscus
  const wallDist = wall.cone
    ? float(wall.cone.r0).add(float(wall.cone.r1 - wall.cone.r0).mul(clamp(lp.y.sub(wall.cone.y0).div(wall.cone.y1 - wall.cone.y0), 0, 1))).sub(length(lp.xz))
    : min(min(lp.x.sub(wall.box[0][0]), float(wall.box[1][0]).sub(lp.x)), min(lp.z.sub(wall.box[0][2]), float(wall.box[1][2]).sub(lp.z)));
  // the stir where a stream falls in: rings running out from it, fading with distance; and a few bubbles there
  const d = length(W.xz.sub(U.hit)), ring = sin(d.mul(1400).sub(U.t.mul(40))).mul(exp(d.mul(-90))).mul(U.stir);
  const meniscus = smoothstep(0.0022, 0.0, wallDist);
  const dir = select(d.greaterThan(1e-5), W.xz.sub(U.hit).div(max(d, 1e-5)), vec2(0, 0));
  // (the normal: up, tilted along the rings' slope)
  const nW = normalize(vec3(dir.x.mul(ring.mul(0.35)), 1, dir.y.mul(ring.mul(0.35))));
  m.normalNode = normalize(cameraViewMatrix.mul(vec4(nW, 0)).xyz);
  // the colour: the floor (white china or copper) seen through the liquid, down and back up through its depth (Beer-Lambert),
  // and the light it scatters back
  const tea = o.kind === 'tea';
  const sigma = tea ? vec3(34, 62, 130).mul(U.steep.mul(0.8).add(0.2)) : vec3(2.2, 0.9, 0.7);
  const floorC = o.floorColor ? vec3(...o.floorColor) : vec3(0.92, 0.9, 0.86);
  const T = exp(sigma.mul(U.depth.mul(2).add(0.004)).negate());
  const scatter = tea ? vec3(0.26, 0.11, 0.022).mul(U.steep.mul(0.4).add(0.3)) : vec3(0.05, 0.07, 0.08);
  const bubbles = smoothstep(0.82, 0.95, mx_noise_float(vec3(W.xz.mul(900), U.t.mul(3)))).mul(smoothstep(0.009, 0.002, d)).mul(U.stir);
  const edgeLight = meniscus.mul(0.08);
  const col = mix(floorC.mul(T).add(scatter.mul(float(1).sub(T))).add(edgeLight), vec3(0.95, 0.9, 0.82), bubbles.mul(tea ? 0.55 : 0.8));
  m.roughnessNode = mix(float(0.035), float(0.3), bubbles);
  m.colorNode = Fn(() => {
    If(insideNode(wall, lp).not().or(U.on.lessThan(0.5)), () => { Discard(); });
    return vec4(col, 1);
  })();
  const mesh = new THREE.Mesh(geo, m); mesh.receiveShadow = true; mesh.castShadow = false; mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 2;
  const P = new THREE.Vector3(), Q = new THREE.Quaternion(), Mx = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1), C = new THREE.Vector3();
  const centre = [(B[0][0] + B[1][0]) / 2, (B[0][1] + B[1][1]) / 2, (B[0][2] + B[1][2]) / 2];
  let floorY = 0;
  // the world height the volume V fills the inside to, at pose (p, q)
  function levelAt(V, p, q) {
    Q.set(...q); P.set(...p); Mx.compose(P, Q, ONE); const e = Mx.elements;
    for (let i = 0; i < ns; i++) ys[i] = e[1] * S[i * 3] + e[5] * S[i * 3 + 1] + e[9] * S[i * 3 + 2] + e[13];
    ys.sort();
    floorY = ys[0];
    const k = V / volume * ns;
    if (k <= 0) return -10;
    if (k >= ns - 1) return ys[ns - 1];
    const i = Math.floor(k); return ys[i] + (ys[i + 1] - ys[i]) * (k - i);
  }
  // the inside's volume (m^3): its bounds' volume times the share of samples that fell inside it
  const volume = (() => { let inside = 0, tot = 0; const rr = rng(91); for (let i = 0; i < 40000; i++) { tot++; if (insideJS(fill, B[0][0] + rr() * ext[0], B[0][1] + rr() * ext[1], B[0][2] + rr() * ext[2])) inside++; } return ext[0] * ext[1] * ext[2] * inside / tot; })();
  return {
    mesh, U, volume, fill, wall,
    // where its particles are hidden: inside the wall as drawn, below the level (and a little above, the level's own thickness)
    maskNode(Wn) {
      const l = U.inv.mul(vec4(Wn, 1)).xyz;
      return select(insideNode(wall, l, 0.002).and(Wn.y.lessThan(U.level.add(0.0018))).and(U.on.greaterThan(0.5)), float(0), float(1));
    },
    // t: run time; V: the volume it holds now (m^3); stir: { hit: [x, z], strength 0..1 } or null; steep 0..1
    update(t, V, stir = null, steep = 0) {
      const { p, q } = o.pose(t);
      const h = V > 1e-7 ? levelAt(V, p, q) : -10;
      U.on.value = h > -5 ? 1 : 0; mesh.visible = h > -5;
      U.level.value = h; U.t.value = t; U.steep.value = steep;
      U.depth.value = Math.max(0, h - floorY);
      Mx.compose(P.set(...p), Q.set(...q), ONE); U.inv.value.copy(Mx).invert();
      C.set(...centre).applyMatrix4(Mx); mesh.position.set(C.x, h, C.z);
      if (stir) { U.hit.value.set(stir.hit[0], stir.hit[1]); U.stir.value = stir.strength; } else U.stir.value = Math.max(0, U.stir.value * 0.9);
    },
    // the number of a frame's particles inside (the fill), with the vessel at pose (p, q); and where fast ones (a stream) meet
    // the level (their mean x, z) and how many
    count(P3, n, v3, p, q, level) {
      Q.set(...q); P.set(...p); Mx.compose(P, Q, ONE); const inv = Mx.clone().invert().elements;
      let k = 0, fx = 0, fz = 0, fn = 0;
      for (let i = 0; i < n; i++) {
        const x = P3[i * 3], y = P3[i * 3 + 1], z = P3[i * 3 + 2];
        const lx = inv[0] * x + inv[4] * y + inv[8] * z + inv[12], ly = inv[1] * x + inv[5] * y + inv[9] * z + inv[13], lz = inv[2] * x + inv[6] * y + inv[10] * z + inv[14];
        if (insideJS(fill, lx, ly, lz)) k++;
        if (v3 && level > -5 && Math.abs(y - level) < 0.012 && insideJS(wall, lx, Math.min(ly, (wall.cone ? wall.cone.y1 : wall.box[1][1]) - 1e-4), lz)) {
          const sp = Math.hypot(v3[i * 3], v3[i * 3 + 1], v3[i * 3 + 2]);
          if (sp > 0.45 && v3[i * 3 + 1] < -0.2) { fx += x; fz += z; fn++; }
        }
      }
      return { inside: k, hit: fn ? [fx / fn, fz / fn] : null, falling: fn };
    },
  };
}
