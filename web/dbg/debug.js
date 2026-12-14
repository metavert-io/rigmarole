// A plain view of the machine run for tuning: every body's collision shapes, moved by the tracks; the ropes; a timeline.
//   ?t=seconds  ?cam=x,y,z,tx,ty,tz  ?speed=1
import * as THREE from 'three/webgpu';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { loadTracks } from 'daedala/tracks';
const q = new URLSearchParams(location.search);
const renderer = new THREE.WebGPURenderer({ antialias: true });
await renderer.init(); renderer.setPixelRatio(devicePixelRatio); renderer.setSize(innerWidth, innerHeight); document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x30343a);
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.01, 50);
const cam = (q.get('cam') ?? '-0.2,1.6,1.9,-0.2,1.0,0').split(',').map(Number);
camera.position.set(cam[0], cam[1], cam[2]);
const controls = new OrbitControls(camera, renderer.domElement); controls.target.set(cam[3], cam[4], cam[5]); controls.update();
scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1.5)); const sun = new THREE.DirectionalLight(0xffffff, 2); sun.position.set(1, 3, 2); scene.add(sun);
const M = await fetch('data/run/machine.json').then(r => r.json()), T = await loadTracks('data/run/tracks');
window.__M = M; window.__T = T;
const colors = { steel: 0xc0c8d0, brass: 0xd8b050, oak: 0x9a6a3a, birch: 0xe0c89a, iron: 0x404448, copper: 0xc07050, felt: 0x5a3a50, terracotta: 0xb05a38, ceramic: 0xeeeeee, glass: 0x99ccdd, wax: 0xeee0b0 };
const matOf = n => new THREE.MeshStandardMaterial({ color: colors[n] ?? 0x888888, roughness: 0.6 });
const geomOf = s => {
  if (s.box) return new THREE.BoxGeometry(s.box[0] * 2, s.box[1] * 2, s.box[2] * 2);
  if (s.roundBox) return new THREE.BoxGeometry((s.roundBox[0] + s.roundBox[3]) * 2, (s.roundBox[1] + s.roundBox[3]) * 2, (s.roundBox[2] + s.roundBox[3]) * 2);
  if (s.sphere !== undefined) return new THREE.SphereGeometry(s.sphere, 20, 14);
  if (s.cylinder) return new THREE.CylinderGeometry(s.cylinder[1], s.cylinder[1], s.cylinder[0] * 2, 20);
  if (s.cone) return new THREE.ConeGeometry(s.cone[1], s.cone[0] * 2, 20);
  if (s.capsule) return new THREE.CapsuleGeometry(s.capsule[1], s.capsule[0] * 2, 3, 8);
  if (s.hull) { const p = []; for (let i = 0; i < s.hull.length; i += 3) p.push(new THREE.Vector3(s.hull[i], s.hull[i + 1], s.hull[i + 2])); return new ConvexGeometry(p); }
  return null;
};
const groups = [];
for (const b of M.bodies) {
  if (b.name === 'bench') { const g = new THREE.Mesh(geomOf(b.shapes[0]), matOf('oak')); g.position.set(...b.at); g.position.z += b.shapes[0].at?.[2] ?? 0; scene.add(g); continue; }
  const pieces = T.parts.filter(n => n === b.name || n.startsWith(b.name + '.'));
  for (const part of pieces) {
    const g = new THREE.Group(); scene.add(g);
    const shapes = part === b.name ? b.shapes : [b.shapes[+part.split('.').pop()]];
    for (const s of shapes) {
      const geo = geomOf(s); if (!geo) continue;
      const m = new THREE.Mesh(geo, matOf(s.material ?? b.material));
      if (s.at && part === b.name) m.position.set(...s.at);
      if (s.quat) m.quaternion.set(...s.quat); else if (s.rotate) m.quaternion.setFromEuler(new THREE.Euler(s.rotate[0] * Math.PI / 180, s.rotate[1] * Math.PI / 180, s.rotate[2] * Math.PI / 180, 'ZYX'));
      g.add(m);
    }
    groups.push({ g, k: T.index(part) });
  }
}
// (rotate in the shapes is x then y then z about the world: three's 'ZYX' order composes it so)
const ropeLines = T.points.filter(n => n.startsWith('rope:')).map(n => { const l = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffeeaa })); scene.add(l); return { n, l }; });
const clothMeshes = (M.cloths ?? []).map(c => { const [nx, ny] = c.cells, idx = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; idx.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); } const geo = new THREE.BufferGeometry(); geo.setIndex(idx); const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xd8c8a8, side: THREE.DoubleSide })); scene.add(m); return { c, m }; });
// the liquid and sand caches: decoded on the CPU, drawn as points
import { decodePoints } from 'daedala/cache/format';
const regions = [];
for (const r of M.regions ?? []) {
  if (!r.dir) continue;
  const base = `data/run/${r.dir}`, man = await fetch(`${base}/cache.json`).then(x => x.json());
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(man.maxCount * 3), 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: r.type === 'sand' ? 0xd8b070 : 0x4aa8ff, size: (r.dx ?? 0.005) * 0.6 }));
  pts.frustumCulled = false; scene.add(pts);
  const chunks = new Map(), gun = async b => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  regions.push({ r, man, pts, geo, base, chunks, shown: -1, async frame(f) { const idx = man.frameIndex[f]; if (!chunks.has(idx.chunk)) chunks.set(idx.chunk, fetch(`${base}/${man.chunks[idx.chunk].file}`).then(x => x.arrayBuffer()).then(b => { const u = new Uint8Array(b); return u[0] === 0x1f && u[1] === 0x8b ? gun(b) : u; })); const data = await chunks.get(idx.chunk); return decodePoints(data.subarray(idx.offset, idx.offset + idx.bytes), man.box, man.attributes, man.velocity); } });
}
const slider = document.getElementById('t'), tv = document.getElementById('tv'), info = document.getElementById('info');
let t = +(q.get('t') ?? 0), playing = false, last = performance.now();
slider.oninput = () => { t = slider.value / 1000 * T.duration; };
document.getElementById('play').onclick = () => { playing = !playing; };
addEventListener('keydown', e => { if (e.key === ' ') playing = !playing; });
function frame() {
  const now = performance.now(); if (playing) { t = Math.min(T.duration, t + (now - last) / 1000 * +(q.get('speed') ?? 1)); slider.value = t / T.duration * 1000; } last = now;
  for (const { g, k } of groups) { const o = T.pose(k, t), b0 = T.pose(k, 0); g.position.set(...o.p); g.quaternion.set(...o.q); void b0; }
  for (const { n, l } of ropeLines) l.geometry.setAttribute('position', new THREE.BufferAttribute(T.pointsAt(n, t), 3));
  for (const { c, m } of clothMeshes) { m.geometry.setAttribute('position', new THREE.BufferAttribute(T.pointsAt(c.points, t), 3)); m.geometry.computeVertexNormals(); }
  for (const R of regions) {
    const f = Math.floor((t - R.man.meta.start) * R.man.fps);
    if (f < 0) { R.pts.visible = f >= -1e9 && false; continue; }
    R.pts.visible = true;
    const ff = Math.min(f, R.man.frames - 1);
    if (ff !== R.shown && !R.busy) { R.busy = true; R.frame(ff).then(d => { const a = R.geo.attributes.position.array; a.fill(0); a.set(d.P.subarray(0, Math.min(d.P.length, a.length))); R.geo.setDrawRange(0, d.count); R.geo.attributes.position.needsUpdate = true; R.shown = ff; R.busy = false; }); }
  }
  const st = M.stages.filter(s => s.t >= 0 && s.t <= t).at(-1);
  tv.textContent = t.toFixed(2) + ' s';
  info.textContent = `${st ? st.name + ': ' + st.title : ''}\n` + M.stages.map(s => `${s.ok ? 'ok' : 'XX'} ${s.name} ${s.t} ${s.done}`).join('\n');
  renderer.render(scene, camera); requestAnimationFrame(frame);
}
window.__demo = { ready: true };
frame();
