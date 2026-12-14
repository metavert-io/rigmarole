// The water, the tea and the sand: their particle caches (daedala/cache) played back as the run goes. Water is drawn as a
// surface made in screen space from the particles (daedala/solvers/liquid-surface), each particle drawn out along its
// velocity and narrower when it falls fast, so a pour reads as one glassy rope of water; what lies in a vessel is drawn as
// that vessel's level (web/src/vessels.js: level in the world, rising with the volume counted in it frame by frame), and
// the particles under it are left out. Sand: a granular surface the same way, and fine grains over it.
import * as THREE from 'three/webgpu';
import { float, vec3, vec4, color, positionLocal, instanceIndex, uniform, select, mix, mx_noise_float, mx_noise_vec3, positionWorld, hash, step, smoothstep, normalWorld, normalView, cameraPosition, cameraViewMatrix, normalize, dot, max, min, length, pow, clamp } from 'three/tsl';
import { createCachePlayer } from 'daedala/cache';
import { createVessel } from './vessels.js';
import { withEnv } from './materials.js';

const q = new URLSearchParams(location.search);

// streams: [{ region, x, z, r, top, bottom: () => y }] — columns a region's material falls down (the sand from its spout):
// there the surface is left out and only the fine grains are drawn, as a falling stream of sand looks
// vessels: [{ name, region, part, fill, wall, kind, before (m^3 held before the region starts), after (m^3 after it stops),
//   floorColor, steepFrom (run s: when the tea starts to brew) }]
export async function createFluids({ renderer, scene, M, T, base = 'data/run', streams = [], vessels: vesselSpecs = [] }) {
  const out = [];
  const vessels = vesselSpecs.map(v => ({ ...v, vessel: createVessel({ ...v, pose: t => T.pose(v.part, t) }), frames: new Map() }));
  for (const v of vessels) scene.add(v.vessel.mesh);
  for (const r of M.regions) {
    if (!r.dir) continue;
    const player = createCachePlayer(renderer, { url: `${base}/${r.dir}`, loop: false, ahead: 3 });
    await player.ready;
    const sand = r.type === 'sand', tea = r.name === 'tea';
    const start = player.manifest.meta?.start ?? r.start, fps = player.manifest.fps, dx = r.dx ?? 0.005;
    const mine = vessels.filter(v => v.region === r.name);
    // each frame as it arrives: what each vessel holds, and where a stream falls into it
    if (mine.length) {
      const upload = player.upload.bind(player);
      player.upload = (f, d) => {
        upload(f, d);
        const t = start + f / fps;
        for (const v of mine) {
          const { p, q: qq } = T.pose(v.part, t), last = v.frames.get(f - 1) ?? v.frames.get(f + 1);
          const c = v.vessel.count(d.P, d.count, d.v, p, qq, last?.level ?? -10);
          const V = c.inside * dx ** 3 / 8;
          v.frames.set(f, { V, hit: c.hit, falling: c.falling, level: v.vessel.U.level.value });
        }
      };
    }
    const U = { on: uniform(0), steep: uniform(0) };
    // (sand: each moving particle, a clump of a few thousand real grains, strewn as a dozen grains round it and drawn out a
    // little along its fall, so the stream reads as a falling curtain of grains; the heap at rest is the surface's alone)
    const per = sand ? 8 : 1, rad = sand ? dx * 0.055 : dx * 0.55;
    const geo = sand ? new THREE.OctahedronGeometry(1, 0) : new THREE.IcosahedronGeometry(1, 1);
    const mat = new THREE.MeshPhysicalNodeMaterial({ roughness: sand ? 0.55 : 0.05, metalness: 0, clearcoat: sand ? 0 : 1, clearcoatRoughness: 0.05, specularIntensity: sand ? 0.9 : 1 });
    const pi = sand ? instanceIndex.div(per) : instanceIndex, P = player.buffers.pos.element(pi), alive = P.w.greaterThan(0.5).and(U.on.greaterThan(0.5));
    const jit = sand ? vec3(hash(instanceIndex.add(11)), hash(instanceIndex.add(37)), hash(instanceIndex.add(73))).sub(0.5).mul(dx * 1.1) : vec3(0);
    const grain = sand ? hash(instanceIndex.add(5)).mul(0.8).add(0.6) : float(1);
    if (sand) {
      const V = player.buffers.vel.element(pi).xyz, sp = length(V), vd = V.div(max(sp, 1e-4)), moving = smoothstep(0.08, 0.3, sp);
      const s = positionLocal.add(vd.mul(dot(positionLocal, vd)).mul(min(sp.mul(3), 2.5)));
      mat.positionNode = s.mul(select(alive, float(rad).mul(grain).mul(moving), float(0))).add(P.xyz).add(jit.mul(float(1).add(sp.mul(0.6))));
      mat.colorNode = mix(mix(color(0xb89462), color(0xf0dcb0), hash(instanceIndex.add(101))), color(0x6a5a48), step(0.93, hash(instanceIndex.add(203)))); mat.emissiveNode = mat.colorNode.mul(0.12);
    } else { mat.positionNode = positionLocal.mul(select(alive, float(rad).mul(grain), float(0))).add(P.xyz).add(jit); mat.colorNode = color(0xd6e6f2); }
    if (!sand) { mat.transparent = true; mat.opacity = 0.78; }
    const mesh = new THREE.InstancedMesh(geo, mat, player.NP * per); mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true;
    let surface = null;
    if (!q.has('drops') && !(sand && q.has('grains'))) {
      try {
        const { createLiquidSurface } = await import('daedala/solvers/liquid-surface');
        const sandMask = streams.some(st => st.region === r.name) ? W => { let keep = float(1); for (const st of streams.filter(s => s.region === r.name)) { st.U = { bottom: uniform(st.bottom()) }; const inside = W.x.sub(st.x).abs().lessThan(st.r).and(W.z.sub(st.z).abs().lessThan(st.r)).and(W.y.lessThan(st.top)).and(W.y.greaterThan(st.U.bottom)); keep = select(inside, float(0), keep); } return keep; } : null;
        const vesselMask = mine.length ? W => mine.reduce((k, v) => k.mul(v.vessel.maskNode(W)), float(1)) : null;
        surface = sand
          // (sand: thick enough to hide what is behind it within a few millimetres, rough, the colour of dry quartz sand; the
          // flecks stay drawn over it)
          ? createLiquidSurface(renderer, player, { radius: dx * 0.8, smooth: dx * 1.5, scale: 0.75, absorption: [260, 300, 360], color: [0.40, 0.29, 0.16], refraction: 0, roughness: 0.92,
            normal: sandNormal, colorAt: sandColor, stretch: 0.02, stretchMax: dx * 2.5, thin: [0.15, 1.0, 0.75], fadeThin: [0.007, 0.016], ...(sandMask && q.has('sandmask') ? { mask: sandMask } : {}) })
          // (water: clear, hot or cold; the tea's colour is in the cup's level, where the water steeps. Fast particles, a falling
          // stream's, are drawn narrower and drawn out along their fall, so a pour is one smooth rope of water; the passes at
          // full resolution, so its edges stay clean)
          : createLiquidSurface(renderer, player, {
            radius: dx * 0.95, smooth: dx * 2.2, scale: 1, grid: 3, absorption: tea ? [9, 4.5, 3] : [3.0, 1.4, 1.0], color: tea ? [0.05, 0.035, 0.02] : [0.03, 0.04, 0.045],
            refraction: 1.4, roughness: 0.02, stretch: 0.016, stretchMax: dx * 3.5, thin: [0.25, 1.1, 0.38],
            ...(vesselMask ? { mask: vesselMask } : {}) });
        surface.mesh.frustumCulled = false; if (!sand) { mesh.visible = false; withEnv(surface.mesh.material, 1); }
      } catch (e) { console.warn('liquid surface unavailable, drawing drops:', e.message); surface = null; }
    }
    scene.add(mesh);
    out.push({ r, player, mesh, U, surface, start, frames: player.manifest.frames, fps });
  }
  const regionOf = name => out.find(x => x.r.name === name);
  return {
    list: out, vessels,
    update(t, camera) {
      for (const f of out) {
        const local = t - f.start, dur = (f.frames - 1) / f.fps, on = local >= 0 && local <= dur + 0.02;
        f.U.on.value = on ? 1 : 0;
        if (on) f.player.update(Math.min(local, dur));
        // (a surface not showing is taken out of the scene, not just hidden: hidden, it still cost a third of the frame)
        if (f.surface) { if (on !== !!f.surface.mesh.parent) { if (on) scene.add(f.surface.mesh); else scene.remove(f.surface.mesh); } if (on && camera) f.surface.update(camera); }
        for (const st of streams) if (st.region === f.r.name && st.U) st.U.bottom.value = st.bottom();
      }
      // the vessels' levels: before the region runs, what they held; while it runs, what the frame on show holds; after, what
      // they were left with
      for (const v of vessels) {
        const f = regionOf(v.region);
        let V = 0, stir = null;
        if (!f || t < f.start) V = v.before ?? 0;
        else if (t > f.start + (f.frames - 1) / f.fps + 0.02) V = v.after ?? 0;
        else {
          const fr = v.frames.get(f.player.frame);
          V = fr ? fr.V : (v.frames.size ? [...v.frames.values()].at(-1).V : (v.before ?? 0));
          if (fr?.hit) stir = { hit: fr.hit, strength: Math.min(1, fr.falling / 25) };
        }
        const steep = v.steepFrom !== undefined ? Math.min(1, Math.max(0, (t - v.steepFrom) / 9)) : 0;
        v.vessel.update(t, V, stir, steep);
      }
    },
    // whether a region's particles are showing at t
    showing(name, t) { const f = regionOf(name); if (!f) return false; const local = t - f.start; return local >= 0 && local <= (f.frames - 1) / f.fps + 0.02; },
    span(name) { const f = regionOf(name); return f ? [f.start, f.start + (f.frames - 1) / f.fps] : null; },
  };
}

// sand's surface: grains on it (a normal that turns grain by grain, and a little at a larger scale where the heap is
// rumpled), its colour golden quartz with darker grains strewn in, darker and browner where it lies thick and packed than
// on a loose skin, and here and there a glint of a crystal face
const sandNormal = ({ W, N }) => normalize(N.add(cameraViewMatrix.mul(vec4(mx_noise_vec3(W.mul(1500)).mul(0.32).add(mx_noise_vec3(W.mul(260)).mul(0.12)), 0)).xyz));
const sandColor = ({ W, thick }) => {
  const patch = mx_noise_float(W.mul(90)).mul(0.5).add(0.5), fine = mx_noise_float(W.mul(2600)).mul(0.5).add(0.5);
  const base = mix(vec3(0.42, 0.29, 0.14), vec3(0.56, 0.41, 0.21), patch).mul(fine.mul(0.35).add(0.8));
  const packed = smoothstep(0.004, 0.025, thick);
  const dark = smoothstep(0.78, 0.86, mx_noise_float(W.mul(3100).add(17)));
  const glint = smoothstep(0.86, 0.92, mx_noise_float(W.mul(4200).add(5)));
  return mix(mix(base, base.mul(vec3(0.72, 0.68, 0.62)), packed), vec3(0.16, 0.12, 0.09), dark.mul(0.7)).add(vec3(0.9, 0.85, 0.7).mul(glint));
};

// the vessels of this run: the copper jug and the cup on the balance (the water), the teacup on the scale (the tea), each
// from its part's look and the region's own measures
export function vesselsOf(M) {
  const body = n => M.bodies.find(b => b.name === n), region = n => M.regions.find(r => r.name === n), list = [];
  const water = region('water'), tea = region('tea');
  const jug = body('jug'), pan = body('pan_r'), scale = body('scale');
  if (jug?.look && water) {
    const { w, h, d } = jug.look, fill = (water.fill ?? []).filter(f => f.body === 'jug').reduce((a, f) => a + (f.box[1][0] - f.box[0][0]) * (f.box[1][1] - f.box[0][1]) * (f.box[1][2] - f.box[0][2]), 0);
    const box = { box: [[-w / 2, 0, -d / 2], [w / 2, h, d / 2]] };
    list.push({ name: 'jug', region: 'water', part: 'jug', fill: box, wall: box, kind: 'water', before: fill, after: (water.held?.jug_litres ?? 0) / 1000, floorColor: [0.55, 0.3, 0.2], seed: 3 });
  }
  if (pan?.look?.cup && water) {
    const r = pan.look.cup.r, y0 = 0.006, y1 = pan.look.cup.h + 0.006;
    list.push({ name: 'cup', region: 'water', part: 'pan_r', fill: { cone: { y0, y1, r0: r, r1: r } }, wall: { cone: { y0, y1, r0: r, r1: r } }, kind: 'water', before: 0, after: (water.held?.cup_litres ?? 0) / 1000, seed: 7 });
  }
  if (scale?.look?.cup && tea) {
    // (the stoneware cup is drawn as it collides: its inside is the cone the tea fills, 4 mm inside the old thin china's)
    const c = scale.look.cup, inside = { cone: { y0: c.floor + 0.004, y1: c.rim, r0: c.rb - 0.004, r1: c.rt - 0.004 } };
    list.push({ name: 'teacup', region: 'tea', part: 'scale', fill: inside, wall: inside, kind: 'tea', before: 0, after: (tea.held?.teacup_litres ?? 0) / 1000, steepFrom: tea.start, seed: 11 });
  }
  return list;
}

// a vessel's contents as a level surface (a heap of sand), in the vessel's frame
export function contents({ shape = 'disc', r = 0.03, w, d, kind = 'water', floor = 0, cz = 0 }) {
  const m = kind === 'sand'
    ? Object.assign(new THREE.MeshStandardNodeMaterial({ roughness: 0.92 }), { colorNode: sandColor({ W: positionWorld, thick: float(0.03) }), normalNode: sandNormal({ W: positionWorld, N: normalView }) })
    : new THREE.MeshPhysicalNodeMaterial({ color: 0xcfe2ee, roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.72 });
  const heap = shape === 'disc' && kind === 'sand';
  const geo = shape === 'disc' ? (heap ? new THREE.ConeGeometry(r, r * 0.35, 28, 1, false) : new THREE.CylinderGeometry(r, r, 1, 32)) : new THREE.BoxGeometry(w, 1, d);
  if (!heap) geo.translate(0, -0.5, 0);
  const mesh = new THREE.Mesh(geo, m); mesh.receiveShadow = true; mesh.visible = false; mesh.position.z = cz;
  return {
    mesh,
    // level: the surface's height above the floor (m); hidden at 0
    set(level, show = true) {
      mesh.visible = show && level > 0.0008;
      if (!mesh.visible) return;
      if (heap) { mesh.position.y = floor + level * 0.6; mesh.scale.set(1, Math.max(level * 2.8 / r, 0.3), 1); }
      else { mesh.position.y = floor + level; mesh.scale.set(1, level, 1); }
    },
  };
}
void normalWorld; void cameraPosition; void normalize; void dot; void max; void pow; void clamp; void smoothstep;
