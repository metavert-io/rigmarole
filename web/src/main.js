// Rigmarole: the page. Plays back the baked run of the machine (Daedala's machine op: every part's track, the cloth and
// ropes, the water and sand caches, the hits and stages) in the attic, with a directed camera (daedala/director) that
// follows the run stage by stage, slows down for the best moments and ends on the whole machine; captions, a step counter,
// a timeline to scrub, a free camera, and sound made from the hits (daedala/sound).
//   ?t=seconds (start paused there)  ?cam=x,y,z,tx,ty,tz (free camera)  ?shot (no interface)  ?autoplay  ?speed=1
import * as THREE from 'three/webgpu';
import { pass, vec4, vec2, float, uv, smoothstep, length, mix, color, uniform } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { loadTracks } from 'daedala/tracks';
import { createDirector } from 'daedala/director';
import { createResolution } from 'daedala/perf';
import * as L from '../../scenes/layout.ts';
import { buildRoom } from './room.js';
import { buildBody } from './props.js';
import * as MAT from './materials.js';
import { createFluids, contents, vesselsOf } from './fluids.js';
import { createFlame, createPuffs, createGlow, createSparks, createConfetti, createBeam } from './effects.js';
import { createAudio } from './audio.js';
import { GROUPS, OVERVIEW } from './shots.js';
import { createLight } from './light.js';
import { createTrough } from './trough.js';

const q = new URLSearchParams(location.search);
const $ = id => document.getElementById(id);
const say = m => { const e = $('loadmsg'); if (e) e.textContent = m; };
const fail = m => { $('loading').classList.add('error'); say(m); throw new Error(m); };
window.__demo = { ready: false };

// ---------------------------------------------------------------- renderer, scene, camera, light
const renderer = new THREE.WebGPURenderer({ antialias: true });
try { await renderer.init(); } catch (e) { fail('This page needs WebGPU (a recent Chrome, Edge or Safari).'); }
if (!renderer.backend?.isWebGPUBackend) fail('This page needs WebGPU (a recent Chrome, Edge or Safari).');
const PR = +(q.get('pr') ?? Math.min(devicePixelRatio, 2));
renderer.setPixelRatio(PR); renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = +(q.get('exp') ?? 1.15);
$('app').appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0a10);
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.01, 60);

say('reading the run…');
const [M, T] = await Promise.all([fetch('data/run/machine.json').then(r => r.ok ? r.json() : null).catch(() => null), loadTracks('data/run/tracks').catch(() => null)]);
if (!M || !T) fail('No baked run: run `npm run bake` first.');
window.__M = M; window.__scene = scene; window.__camera = camera; window.__THREE = THREE;

// the light over the run (web/src/light.js): the lanterns, the dawn, the sun as the curtain opens, the sky and town outside,
// the environment the metals reflect, and the shafts and dust in the air
const light = createLight({ renderer, scene, camera, L, M }); window.__light = light;
scene.add(buildRoom({ L: { ...L, SUN_DIR: L.SUN_DIR }, U: {} }));

// ---------------------------------------------------------------- the machine's parts, moved by their tracks
say('building the machine…');
const parts = [];
const byBody = new Map(M.bodies.map(b => [b.name, b]));
for (let k = 0; k < T.parts.length; k++) {
  const name = T.parts[k], info = T.manifest.parts[k], b = byBody.get(info.body);
  if (!b) continue;
  const obj = buildBody(b, info.piece);
  if (!obj) continue;
  const holder = new THREE.Group(); holder.add(obj); holder.matrixAutoUpdate = false; scene.add(holder);
  parts.push({ k, name, holder, moving: info.count > 1 });
  T.apply(k, 0, holder); holder.updateMatrix();
}
// ropes: each a chain of beads from the run (edition 2: straight when taut, sagging when slack, wrapping its pulleys,
// dangling in two after a cut), drawn as a thin cylinder per link, instanced; a run with only ends and pulleys (edition 1)
// is drawn through those, and gone once cut
const ropes = [];
const ropeMat = { string: MAT.cord(0xefe6d2), chain: MAT.iron(), cord: MAT.cord(0xb89a6a) };
const linkGeo = new THREE.CylinderGeometry(1, 1, 1, 6);
for (const r of M.ropes) {
  const pn = `rope:${r.name}`; if (!T.points.includes(pn)) continue;
  const n = T.manifest.points[T.points.indexOf(pn)].n, look = r.look ?? {};
  const kind = r.name === 'chain' ? 'chain' : ['string', 'thread'].includes(r.name) ? 'string' : 'cord';
  const radius = kind === 'chain' ? 0.0028 : kind === 'string' ? 0.0007 : 0.0011;
  const mesh = new THREE.InstancedMesh(linkGeo, ropeMat[kind], n - 1); mesh.castShadow = true; mesh.frustumCulled = false; scene.add(mesh);
  ropes.push({ r, pn, n, mesh, radius, buf: new Float32Array(n * 3), cut: r.cut, beads: !!r.beads, toSurface: look.toSurface ?? (r.name === 'chain' || r.name === 'hold' ? 0.03 : 0) });
}
const Y_ = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), M4 = new THREE.Matrix4(), Qr = new THREE.Quaternion(), Sr = new THREE.Vector3(), Pr = new THREE.Vector3();
function updateRopes(t) {
  for (const R of ropes) {
    const cutNow = R.cut >= 0 && t >= R.cut;
    T.pointsAt(R.pn, t, R.buf);
    const broken = cutNow ? (R.beads ? (R.r.cutBead ?? -1) : -2) : -1;
    for (let i = 0; i < R.n - 1; i++) {
      if (broken === -2 || i === broken) { M4.makeScale(0, 0, 0); R.mesh.setMatrixAt(i, M4); continue; }
      A.fromArray(R.buf, i * 3); B.fromArray(R.buf, i * 3 + 3);
      // (the chain and the hold-back cord end at the iron ball's surface, not its middle)
      if (R.toSurface && i === R.n - 2 && R.r.ends[1].body === 'wball') { D.subVectors(A, B).normalize(); B.addScaledVector(D, R.toSurface); }
      if (R.toSurface && i === 0 && R.r.ends[0].body === 'wball') { D.subVectors(B, A).normalize(); A.addScaledVector(D, R.toSurface); }
      D.subVectors(B, A); const len = D.length();
      Pr.addVectors(A, B).multiplyScalar(0.5); Qr.setFromUnitVectors(Y_, len > 1e-9 ? D.normalize() : Y_); Sr.set(R.radius, Math.max(len, 1e-5), R.radius);
      M4.compose(Pr, Qr, Sr); R.mesh.setMatrixAt(i, M4);
    }
    R.mesh.instanceMatrix.needsUpdate = true;
  }
}
// the jug's dashpot: a brass cylinder on a foot behind the cradle, its piston rod pinned to the jug's back wall, sliding in and
// out as the jug turns (the hinge's damping, which the run simulates, made visible: why it tips back steadily, not falling)
const dashpot = (() => {
  const jb = byBody.get('jug'), sb = byBody.get('jug_stand'); if (!jb || !sb?.look?.pin) return null;
  const pin = sb.look.pin, foot = [pin[0] + 0.03, L.BENCH_Y + 0.006, pin[2] - 0.075], onJug = [0.03, 0.012, -(jb.look.d / 2 + jb.look.t) - 0.004];
  const bm = MAT.brass(), sm = MAT.steel(), g = new THREE.Group();
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 1, 16), bm), rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 1, 8), sm);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.006, 20), bm), eye = new THREE.Mesh(new THREE.TorusGeometry(0.004, 0.0012, 6, 12), bm);
  base.position.set(...foot); for (const m of [barrel, rod, base, eye]) { m.castShadow = true; m.receiveShadow = true; g.add(m); }
  scene.add(g);
  const F = new THREE.Vector3(...foot), J = new THREE.Vector3(), Dd = new THREE.Vector3(), Qd = new THREE.Quaternion(), Up = new THREE.Vector3(0, 1, 0);
  return {
    update(t) {
      const h = parts.find(p => p.name === 'jug')?.holder; if (!h) return;
      J.set(...onJug).applyMatrix4(h.matrix);
      Dd.subVectors(J, F); const len = Dd.length(); Dd.normalize(); Qd.setFromUnitVectors(Up, Dd);
      const bl = 0.06;   // the barrel's length; the rod the rest
      barrel.position.copy(F).addScaledVector(Dd, bl / 2 + 0.003); barrel.quaternion.copy(Qd); barrel.scale.set(1, bl, 1);
      rod.position.copy(J).addScaledVector(Dd, -(len - bl) / 2); rod.quaternion.copy(Qd); rod.scale.set(1, Math.max(len - bl + 0.01, 0.005), 1);
      eye.position.copy(J); eye.quaternion.copy(Qd);
    },
  };
})();
// rope wound on a drum: coils round it, as many as the drum has taken in since the start (the bucket's rope on the oak drum,
// the curtain's cord on the last wheel's)
const coils = M.ropes.flatMap(r => r.ends.filter(e => e.drum).map(e => ({ r, e }))).map(({ r, e }) => {
  const part = parts.find(p => p.name === e.drum); if (!part) return null;
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), ropeMat.cord); mesh.castShadow = true; part.holder.children[0].add(mesh);
  const zAt = r.name === 'bucket_rope' ? 0.03 : 0.012, width = r.name === 'bucket_rope' ? 0.034 : 0.02;
  // (the drum's turn since the start about its axis, the way that winds the rope on, counted frame by frame so whole turns add up)
  const fps = M.fps, nF = M.frames, wound = new Float32Array(nF), q0 = T.pose(e.drum, 0).q, Q0i = new THREE.Quaternion(q0[0], q0[1], q0[2], q0[3]).invert();
  let prevA = 0, acc = 0;
  for (let f = 0; f < nF; f++) { const q = T.pose(e.drum, f / fps).q, rel = new THREE.Quaternion(q[0], q[1], q[2], q[3]).multiply(Q0i), a = 2 * Math.atan2(rel.z, rel.w); let d = a - prevA; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; acc += d; prevA = a; wound[f] = acc * e.wrap / (2 * Math.PI); }
  let last = -1;
  return { update(t) {
    const fpos = Math.min(Math.max(t * fps, 0), nF - 1), f0 = Math.floor(fpos), f1 = Math.min(f0 + 1, nF - 1), turns = Math.max(0, wound[f0] + (wound[f1] - wound[f0]) * (fpos - f0));
    if (Math.abs(turns - last) < 0.02) return; last = turns;
    mesh.geometry.dispose();
    if (turns < 0.05) { mesh.geometry = new THREE.BufferGeometry(); return; }
    const pts = [], n = Math.ceil(turns * 32), pitch = 0.0024, rr = e.radius + 0.0011;
    for (let i = 0; i <= n; i++) { const a = -(i / 32) * 2 * Math.PI * e.wrap, z = zAt - width / 2 + ((i / 32) * pitch) % width; pts.push(new THREE.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, z)); }
    mesh.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, 0.0011, 5, false);
  } };
}).filter(Boolean);

// cloth: the sail, the curtain and the pennant, as meshes whose points come from the tracks
const cloths = [];
const clothMats = { sail: MAT.linen(0xf0e6cc), curtain: (() => { const m = MAT.linen(0xc9b48a); m.emissive = new THREE.Color(0x3a4a70); m.emissiveIntensity = 0.0; return m; })(), pennant: MAT.linen(0xb8322a) };
for (const c of M.cloths ?? []) {
  const [nx, ny] = c.cells, idx = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
  const geo = new THREE.BufferGeometry(), n = (nx + 1) * (ny + 1);
  const uvs = new Float32Array(n * 2); for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { uvs[(j * (nx + 1) + i) * 2] = i / nx; uvs[(j * (nx + 1) + i) * 2 + 1] = 1 - j / ny; }
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, clothMats[c.name] ?? MAT.linen()); mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh);
  cloths.push({ c, mesh, geo });
}
function updateCloths(t) { for (const C of cloths) { T.pointsAt(C.c.points, t, C.geo.attributes.position.array); C.geo.attributes.position.needsUpdate = true; C.geo.computeVertexNormals(); } }

// ---------------------------------------------------------------- water and sand
say('loading the water and the sand…');
// (the sand's stream: from the spout's foot down to the bucket's rim as the bucket sinks, drawn as fine grains alone)
const hopB = M.bodies.find(b => b.name === 'hopper'), bktB = M.bodies.find(b => b.name === 'bucket');
const sandStreams = hopB && bktB ? [{ region: 'sand', x: hopB.at[0], z: hopB.at[2] + hopB.look.out / 2, r: hopB.look.out / 2 + 0.012, top: hopB.at[1] - 0.022, bottom: () => (window.__bucketY ?? bktB.at[1]) + bktB.look.h + 0.004 }] : [];
const fluids = await createFluids({ renderer, scene, M, T, streams: sandStreams, vessels: vesselsOf(M) }); window.__fluids = fluids;
const region = Object.fromEntries(M.regions.map(r => [r.name, r]));
const holder = name => parts.find(p => p.name === name)?.holder;
// vessel contents: in the vessel's own frame (its holder), shown when the region's particles are not
const vessels = [];
const addContents = (part, o, level) => { const h = holder(part); if (!h) return null; const c = contents(o); h.children[0].add(c.mesh); vessels.push({ c, level }); return c; };
const jugLook = byBody.get('jug')?.look, bucketLook = byBody.get('bucket')?.look, panLook = byBody.get('pan_r')?.look, scaleLook = byBody.get('scale')?.look, hopLook = byBody.get('hopper')?.look;
const heldL = (reg, m) => (region[reg]?.held?.[m] ?? 0);
// (the water in the jug and the cup, and the tea: their levels, drawn by the fluids (web/src/vessels.js))
void jugLook; void panLook; void scaleLook;
addContents('bucket', { shape: 'disc', r: bucketLook.r * 0.95, kind: 'sand', floor: 0.004 }, t => (t > (fluids.span('sand')?.[1] ?? 1e9) ? heldL('sand', 'bucket_kg') / 1550 / (Math.PI * bucketLook.r ** 2) : 0));
addContents('hopper', { shape: 'box', w: hopLook.out + (hopLook.top - hopLook.out) * 0.74 - 0.002, d: hopLook.out + (hopLook.depth - hopLook.out) * 0.74 - 0.004, cz: (hopLook.out + (hopLook.depth - hopLook.out) * 0.74) / 2, kind: 'sand', floor: 0.067 }, t => t < (fluids.span('sand')?.[0] ?? 1e9) ? 0.016 : 0);
// the trough's water: its waves (the boat's wake, the jet's ruffling) run once over the run here and played back (web/src/trough.js)
const trough = createTrough({ M, T }); if (trough) scene.add(trough.mesh); window.__trough = trough;

// ---------------------------------------------------------------- effects: the flame, the burning string, the sun's spot, steam, confetti
const heat = name => (M.events.find(e => e.kind === 'heat' && e.heat === name) ?? null);
const candleBody = byBody.get('candle'), cl = candleBody.look, wickAt = [candleBody.at[0], candleBody.at[1] + cl.holder + cl.h + 0.004, candleBody.at[2]];
const flame = createFlame({ at: wickAt }); scene.add(flame.group); flame.light.distance = 1.2;
const fuseAt = name => M.events.find(e => e.kind === 'lit' && e.fuse === name)?.at;
const F = M.fuses ?? {};
const ember1 = createGlow({ at: fuseAt('string') ?? wickAt, size: 0.025 }), ember2 = createGlow({ at: fuseAt('thread') ?? wickAt, size: 0.03, color: 0xffe0a0, strength: 4 });
scene.add(ember1.sprite, ember2.sprite);
const smoke = createPuffs({ count: 220, color: 0xb8b4ae, size: [0.006, 0.05], rise: 0.07, life: 3.2, opacity: 0.22 });
if (F.string?.lit >= 0) smoke.emit(F.string.lit - 0.3, F.string.parted + 0.6, 22, fuseAt('string'), 5);
if (F.thread?.lit >= 0) smoke.emit((heat('sun')?.t ?? F.thread.lit) + 0.2, F.thread.parted + 0.8, 26, fuseAt('thread'), 7);
scene.add(smoke.mesh);
const sparks = F.string?.lit >= 0 ? createSparks({ at: fuseAt('string'), t0: F.string.lit, t1: F.string.parted, count: 50 }) : null; if (sparks) scene.add(sparks.mesh);
const steam = createPuffs({ count: 260, color: 0xf2f0ec, size: [0.01, 0.07], rise: 0.06, life: 4, opacity: 0.09, spread: 0.02 });
const urnB = byBody.get('urn'); steam.emit(-6, 40, 5, [urnB.at[0], urnB.at[1] + urnB.look.h + 0.055, urnB.at[2]], 9);
const teaStart = fluids.span('tea')?.[0] ?? 1e9, scaleB = byBody.get('scale');
const steam2 = createPuffs({ count: 160, color: 0xf6f2ea, size: [0.012, 0.06], rise: 0.05, life: 3.5, opacity: 0.08, spread: 0.02 });
steam2.emit(teaStart + 1, 60, 7, t => { const p = T.pose('scale', t).p; return [p[0], p[1] + 0.05, p[2]]; }, 13);
scene.add(steam.mesh, steam2.mesh);
const bellStage = M.stages.find(s => s.name === 'bell'), bellB = byBody.get('bell');
const confetti = createConfetti({ at: [bellB.at[0], bellB.at[1] + 0.02, bellB.at[2]], t0: bellStage?.t > 0 ? bellStage.t : 1e9 }); scene.add(confetti.mesh);
// the lens's cone (the shafts of sunlight are the light's: web/src/light.js)
const lensL = byBody.get('lens_stand').look;
const beam = createBeam({ from: lensL.at, to: fuseAt('thread') ?? lensL.at, r0: lensL.r * 0.95 }); scene.add(beam.mesh);
const sunOn = heat('sun')?.t ?? 1e9, curtainStage = M.stages.find(s => s.name === 'curtain');

// ---------------------------------------------------------------- the director: a shot per stage, slow motion, the reveal
const stages = M.stages.filter(s => s.t >= 0), stageBy = Object.fromEntries(M.stages.map(s => [s.name, s]));
const at0 = name => byBody.get(name)?.at;
const SPECIAL = {
  pot: () => ({ points: [at0('wball'), at0('pot'), at0('jug')] }),
  balance_sand: () => ({ points: [[at0('hopper')[0], at0('hopper')[1] + 0.09, at0('hopper')[2] + 0.05], at0('bucket'), [at0('bucket')[0], at0('bucket')[1] - 0.04, at0('bucket')[2]]] }),
  train: () => ({ points: [at0('bucket'), [at0('bucket')[0], at0('bucket')[1] - 0.2, at0('bucket')[2]], at0('drum'), at0('gearD')] }),
};
// one director stage per shot group: from its first stage's start to its last stage's end
const shotStages = GROUPS.map(gp => {
  const ss = gp.stages.map(n => stageBy[n]).filter(s => s && s.t >= 0); if (!ss.length) return null;
  const focus = gp.focus ? SPECIAL[gp.focus]() : ss.length === 1 ? ss[0].focus : { points: ss.flatMap(s => s.focus?.points ?? (s.focus?.part ? [T.pose(s.focus.part, s.t).p] : [])) };
  return { name: gp.stages.join('+'), t: ss[0].t, done: Math.max(...ss.map(s => s.done)), focus, shot: gp.shot };
}).filter(Boolean);
const director = createDirector({
  stages: shotStages,
  duration: M.seconds, poseOf: (part, t) => T.pose(part, t), overview: OVERVIEW,
  options: { aspect: innerWidth / innerHeight, intro: 1.2, reveal: 7, hold: 0.8, lead: 0.4, minShot: 0.8, fov: 38 },
});
window.__director = director;
const realEnd = director.realDuration;

// ---------------------------------------------------------------- the picture: bloom, a vignette, a little grain
const pipe = new THREE.RenderPipeline(renderer);
const sp = pass(scene, camera);
const col = sp.getTextureNode('output');
// (with the shafts of sunlight in the air: they need the sun's shadow map, so the picture is made again once it exists)
let raysOn = false;
const makeOutput = () => {
  raysOn = light.ready();
  const lit = light.post(sp, col), glow = bloom(lit, 0.32, 0.5, 0.85);
  const vig = smoothstep(1.25, 0.3, length(uv().sub(0.5).mul(vec2(1.25, 1.0))));
  pipe.outputNode = vec4(lit.add(glow).rgb.mul(vig.mul(0.42).add(0.58)), 1); pipe.needsUpdate = true;
};
makeOutput();
const res = createResolution({ apply: s => sp.setResolutionScale(s), min: 0.6 });

// ---------------------------------------------------------------- the interface
const audio = createAudio(M);
let r = 0, playing = false, started = false, free = false, scrubbing = false, speed = +(q.get('speed') ?? 1);
const controls = new OrbitControls(camera, renderer.domElement); controls.enabled = false; controls.enableDamping = true; window.__controls = controls;
const timeline = $('timeline'), stepEl = $('step'), capT = $('captitle'), capC = $('capbody'), capS = $('capsolver');
timeline.max = String(realEnd);
// marks on the timeline where each stage starts
{ const marks = $('marks'); for (const s of stages) { const d = document.createElement('i'); d.style.left = `${(director.realAt(s.t) / realEnd) * 100}%`; d.title = s.title; marks.appendChild(d); } }
const total = M.stages.length;
function setCaption(s, idx) {
  if (!s) { stepEl.innerHTML = '&nbsp;'; capT.textContent = ''; capC.textContent = ''; capS.textContent = ''; $('caption').classList.remove('on'); return; }
  stepEl.innerHTML = `Step <b>${idx + 1}</b> of ${total}`; capT.textContent = s.title; capC.textContent = s.caption; capS.textContent = s.solver; $('caption').classList.add('on');
}
function start() {
  started = true; playing = true; r = 0; $('title').classList.add('gone'); document.body.classList.add('running');
  audio.start(); $('sound').classList.toggle('off', audio.muted);
}
$('start').onclick = start;
$('replay').onclick = () => { r = 0; playing = true; $('end').classList.remove('on'); };
$('endreplay').onclick = () => { r = 0; playing = true; $('end').classList.remove('on'); };
$('play').onclick = () => { playing = !playing; if (r >= realEnd) r = 0; };
$('free').onclick = () => { free = !free; controls.enabled = free; $('free').classList.toggle('on', free); if (free) { const a = director.at(r); controls.target.set(...a.look); controls.update(); } };
$('sound').onclick = () => { if (!audio.on) audio.start(); audio.setMuted(!audio.muted); $('sound').classList.toggle('off', audio.muted); };
timeline.oninput = () => { scrubbing = true; r = +timeline.value; };
timeline.onchange = () => { scrubbing = false; };
addEventListener('keydown', e => { if (e.key === ' ' && started) { playing = !playing; e.preventDefault(); } if (e.key === 'f') $('free').click(); });
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
if (q.has('shot')) document.body.classList.add('shot');
if (q.has('t')) { started = true; r = director.realAt(+q.get('t')); $('title').classList.add('gone'); document.body.classList.add('running'); }
if (q.has('autoplay')) start();
if (q.has('cam')) { const c = q.get('cam').split(',').map(Number); free = true; controls.enabled = true; camera.position.set(c[0], c[1], c[2]); controls.target.set(c[3], c[4], c[5]); controls.update(); }

// ---------------------------------------------------------------- the frame
const clock = new THREE.Clock();
let last = performance.now(), frames = 0, fpsT = 0, fps = 0, lastStage = null, frameNo = 0;
const listener = { position: [0, 1, 1], right: [1, 0, 0] };
function frame() {
  const now = performance.now(), dtMs = now - last; last = now;
  const dt = Math.min(clock.getDelta(), 0.1);
  if (started && playing && !scrubbing) { r += dt * speed; if (r >= realEnd) { r = realEnd; playing = false; $('end').classList.add('on'); } }
  if (!started) r = 0;
  const shot = director.at(Math.min(r, realEnd)), t = started ? shot.simTime : 0;
  // the camera: the director's, or the free one
  if (!free) {
    if (!started) { const a = performance.now() / 1000 * 0.05, o = OVERVIEW; camera.position.set(o.centre[0] + Math.sin(a) * 0.35 + o.eye[0] - o.centre[0], o.eye[1], o.eye[2]); camera.lookAt(...o.centre); }
    else { camera.position.set(...shot.eye); camera.lookAt(...shot.look); }
    if (Math.abs(camera.fov - shot.fov) > 0.01) { camera.fov = shot.fov; camera.updateProjectionMatrix(); }
  } else controls.update();
  // the parts, ropes, cloth, fluids at time t
  for (const p of parts) if (p.moving) { T.apply(p.k, t, p.holder); p.holder.updateMatrix(); }
  window.__bucketY = T.pose('bucket', t).p[1];
  updateRopes(t); updateCloths(t); fluids.update(t, camera); trough?.update(t); dashpot?.update(t); for (const c of coils) c.update(t);
  for (const v of vessels) v.c.set(v.level(t));
  // the light: the sun comes in as the curtain opens (its shadow does the rest); the sky brightens toward sunrise
  const edge = T.pose('ring0', t).p[0], open = Math.min(1, Math.max(0, (edge - L.WINDOW.x[0]) / (L.WINDOW.x[1] - L.WINDOW.x[0])));
  beam.U.k.value = t >= sunOn && (F.thread?.parted < 0 || t < F.thread.parted + 0.5) ? 1 : 0;
  light.update(t, open, { curtain: clothMats.curtain, frame: frameNo });
  // the flame, the burning string, the focused sun
  flame.update(t, 1);
  const f1 = F.string, f2 = F.thread;
  ember1.set(f1 && t >= f1.lit && t < f1.parted + 0.15 ? 1 : (f1 && t >= f1.lit - 1 && t < f1.lit ? 0.25 * (t - f1.lit + 1) : 0), 0.8 + 0.2 * Math.sin(t * 30));
  ember2.set(t >= sunOn && f2 && t < f2.parted + 0.1 ? 1 : 0, 0.85 + 0.15 * Math.sin(t * 23));
  smoke.update(t); steam.update(t); steam2.update(t); sparks?.update(t); confetti.update(t);
  // captions: the latest stage begun
  let idx = -1; for (let i = 0; i < M.stages.length; i++) if (M.stages[i].t >= 0 && M.stages[i].t <= t + 0.05) idx = i;
  const s = started ? M.stages[idx] : null;
  if (s !== lastStage) { setCaption(s, idx); lastStage = s; }
  if (!scrubbing) timeline.value = String(r);
  $('clock').textContent = `${t.toFixed(1)} s${shot.speed < 0.99 ? `  ×${shot.speed.toFixed(2)}` : ''}`;
  // sound, heard from the camera
  listener.position = camera.position.toArray(); listener.right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).toArray();
  audio.update(started && playing ? t : t, listener, shot.speed);
  pipe.render();
  if (!raysOn && light.ready()) makeOutput();
  res.feed(dtMs);
  frames++; frameNo++; fpsT += dtMs; if (fpsT > 1000) { fps = frames * 1000 / fpsT; frames = 0; fpsT = 0; }
  Object.assign(window.__demo, { ready: true, t, r, playing, started, fps: +fps.toFixed(1), scale: res.scale, stage: s?.name ?? null, step: idx + 1, realDuration: realEnd });
  requestAnimationFrame(frame);
}
$('loading').classList.add('gone');
window.__demo.seek = sec => { started = true; r = director.realAt(sec); $('title').classList.add('gone'); document.body.classList.add('running'); };
// (the real (shown) time, for the shot tools)
window.__demo.seekReal = rr => { started = true; r = rr; $('title').classList.add('gone'); document.body.classList.add('running'); };
window.__demo.play = () => start();
requestAnimationFrame(frame);
