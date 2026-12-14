// What each body of the machine looks like, built in its own frame (the frame the tracks move): its `look` from the
// layout when it has one (a helix of brass wire, dominoes with pips, a book, a candlestick, bellows, a boat, gears with
// teeth, a copper urn...), else its collision shapes drawn plainly in its material.
import * as THREE from 'three/webgpu';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as MAT from './materials.js';
import { drawnGeometry, pieceQuat } from 'daedala/solvers/machine-drawn';

const DEG = Math.PI / 180;
const mats = new Map();
const mat = name => { if (!mats.has(name)) mats.set(name, MAT.byName(name)); return mats.get(name); };
const own = (name, make) => { if (!mats.has(name)) mats.set(name, make()); return mats.get(name); };
const mesh = (geo, m, o = {}) => { const x = new THREE.Mesh(geo, m); x.castShadow = o.cast ?? true; x.receiveShadow = true; if (o.at) x.position.set(...o.at); if (o.quat) x.quaternion.set(...o.quat); if (o.rot) x.rotation.set(...o.rot); return x; };
const shapeQuat = s => s.quat ? new THREE.Quaternion(...s.quat) : s.rotate ? new THREE.Quaternion().setFromEuler(new THREE.Euler(s.rotate[0] * DEG, s.rotate[1] * DEG, s.rotate[2] * DEG, 'ZYX')) : new THREE.Quaternion();
function roundBox(hx, hy, hz, r) { const m = Math.min(hx, hy, hz); return new RoundedBoxGeometry(hx * 2, hy * 2, hz * 2, 2, Math.min(r, m * 0.9)); }

// the plain drawing of one collision shape
export function shapeMesh(s, m) {
  let geo;
  if (s.box) geo = roundBox(...s.box, 0.0012);
  else if (s.roundBox) geo = roundBox(s.roundBox[0] + s.roundBox[3], s.roundBox[1] + s.roundBox[3], s.roundBox[2] + s.roundBox[3], s.roundBox[3]);
  else if (s.sphere !== undefined) geo = new THREE.SphereGeometry(s.sphere, 24, 16);
  else if (s.cylinder) geo = new THREE.CylinderGeometry(s.cylinder[1], s.cylinder[1], s.cylinder[0] * 2, 24);
  else if (s.cone) geo = new THREE.ConeGeometry(s.cone[1], s.cone[0] * 2, 24);
  else if (s.capsule) geo = new THREE.CapsuleGeometry(s.capsule[1], s.capsule[0] * 2, 3, 10);
  else if (s.hull) { const p = []; for (let i = 0; i < s.hull.length; i += 3) p.push(new THREE.Vector3(s.hull[i], s.hull[i + 1], s.hull[i + 2])); geo = new ConvexGeometry(p); }
  if (!geo) return null;
  const x = mesh(geo, m);
  if (s.at) x.position.set(...s.at);
  x.quaternion.copy(shapeQuat(s));
  return x;
}

// ---------------------------------------------------------------- textures drawn in a canvas
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; return t;
}
const pipTex = new Map();
function dominoFace(a, b, tint) {
  const key = `${a}${b}${tint}`; if (pipTex.has(key)) return pipTex.get(key);
  const t = canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = tint; g.fillRect(0, 0, w, h);
    const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, 'rgba(255,255,255,0.10)'); grd.addColorStop(1, 'rgba(0,0,0,0.12)'); g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a1d14'; g.fillRect(14, h / 2 - 2, w - 28, 4);
    const spots = { 0: [], 1: [[0.5, 0.5]], 2: [[0.28, 0.28], [0.72, 0.72]], 3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]], 4: [[0.28, 0.28], [0.72, 0.28], [0.28, 0.72], [0.72, 0.72]], 5: [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]], 6: [[0.28, 0.2], [0.72, 0.2], [0.28, 0.5], [0.72, 0.5], [0.28, 0.8], [0.72, 0.8]] };
    const half = (n, y0) => { for (const [u, v] of spots[n]) { g.beginPath(); g.arc(u * w, y0 + v * h / 2, 9, 0, Math.PI * 2); g.fill(); } };
    half(a, 0); half(b, h / 2);
  });
  pipTex.set(key, t); return t;
}
function bookTex() {
  return canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#4b2419'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,220,180'},${Math.random() * 0.05})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    g.strokeStyle = '#c9a24a'; g.lineWidth = 3; g.strokeRect(14, 14, w - 28, h - 28); g.lineWidth = 1.5; g.strokeRect(24, 24, w - 48, h - 48);
    g.fillStyle = '#c9a24a'; for (const y of [0.18, 0.82]) { g.fillRect(w * 0.3, h * y, w * 0.4, 3); }
    g.beginPath(); g.arc(w / 2, h / 2, 34, 0, Math.PI * 2); g.lineWidth = 3; g.stroke();
    g.beginPath(); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + Math.cos(a) * 28, h / 2 + Math.sin(a) * 28); } g.lineWidth = 1.5; g.stroke();
  });
}

// ---------------------------------------------------------------- the parts
// a drawn piece's material: its look (a name of the page's), else its material; a domino's and a book's are per face
const LOOKS = {
  lensglass: MAT.glass, terracotta: MAT.terracotta, wax: MAT.wax, ceramic: MAT.ceramic, steel: MAT.steel, iron: MAT.iron, brass: MAT.brass, copper: MAT.copper,
  stoneware: () => { const m = MAT.ceramic(); m.color = new THREE.Color(0xe9e2d2); m.roughness = 0.28; return m; },
  wick: () => new THREE.MeshStandardNodeMaterial({ color: 0x1a1410, roughness: 1 }),
  ebony: () => MAT.paint(0x1e1612), 'boat-paint': () => MAT.paint(0x2f5a6e),
  deck: () => MAT.wood({ axis: 'x', light: [0.75, 0.56, 0.32], dark: [0.5, 0.33, 0.16] }),
  'oak-x': () => MAT.wood({ axis: 'x' }), 'oak-y': () => MAT.wood({ axis: 'y' }), 'oak-z': () => MAT.wood({ axis: 'z', light: [0.7, 0.5, 0.3], dark: [0.4, 0.25, 0.12] }),
  sightglass: () => new THREE.MeshPhysicalNodeMaterial({ color: 0xf4f8f6, roughness: 0.04, metalness: 0, transmission: 0.92, transparent: true, opacity: 0.35, ior: 1.5, thickness: 0.008 }),
  teabag: () => MAT.paper(0xe6dcc4), string: () => MAT.cord(0xefe6d2), tag: () => MAT.paper(0xb8462e),
  pages: () => { const mm = new THREE.MeshStandardNodeMaterial({ roughness: 0.9 }); mm.colorNode = vecPages(); return mm; },
};
const lookMat = (b, look, material) => {
  const key = look ?? material ?? 'oak';
  if (key === 'domino') {
    const tint = b.name.startsWith('grow') ? '#efe3c8' : '#f4ead4', n = b.name.length * 7 + (b.name.charCodeAt(b.name.length - 1) || 0), a = n % 7, bb = (n * 3) % 7;
    const face = own(`dom${a}${bb}`, () => new THREE.MeshPhysicalNodeMaterial({ map: dominoFace(a, bb, tint), roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.1 }));
    const side = own('domside', () => new THREE.MeshPhysicalNodeMaterial({ color: 0xece0c4, roughness: 0.35, clearcoat: 0.5 }));
    return [face, face, side, side, side, side];
  }
  if (key === 'book') { const cover = own('bookcover', () => new THREE.MeshPhysicalNodeMaterial({ map: bookTex(), roughness: 0.55, clearcoat: 0.25 })), pg = own('pages', LOOKS.pages); return [cover, cover, pg, pg, cover, pg]; }
  if (LOOKS[key]) return own(key, LOOKS[key]);
  return own(key, () => MAT.byName(key));
};
// a body drawn from the pieces the machine collided with (its `draw`: daedala/solvers/machine-drawn), so what is seen is
// what collided; a breakable body's piece, just that piece
function drawnBody(b, g, piece) {
  const list = piece >= 0 ? [b.draw[piece]] : b.draw;
  for (const pc of list) {
    if (!pc) continue;
    const x = mesh(drawnGeometry(pc), lookMat(b, pc.look, pc.material ?? b.material));
    if (pc.look === 'sightglass' || pc.look === 'lensglass') x.castShadow = false;
    if (pc.at) x.position.set(...pc.at);
    x.quaternion.set(...pieceQuat(pc));
    g.add(x);
  }
  return g;
}

export function buildBody(b, piece = -1) {
  const L = b.look ?? {}, g = new THREE.Group(); g.name = b.name;
  const plainShapes = (shapes = b.shapes, mm = null) => { for (const s of shapes) { const x = shapeMesh(s, mm ?? mat(s.material ?? b.material)); if (x) g.add(x); } };
  if (b.draw?.length) return drawnBody(b, g, piece);
  if (piece >= 0) { const s = b.shapes[piece]; const x = shapeMesh({ hull: s.hull }, own('terracotta', MAT.terracotta)); if (x) g.add(x); return g; }
  switch (L.kind) {
    case 'floor': case 'bench': return null;   // the room draws these
    case 'channel': {
      const om = own(`oak-${b.name}`, () => MAT.wood({ axis: 'x', light: [0.62, 0.42, 0.24], dark: [0.36, 0.22, 0.11] }));
      // (the rail and its trestles: the shapes it collided with; the trestles darker, their grain upright)
      plainShapes(b.shapes.filter(s => s.name !== 'trestle'), om);
      plainShapes(b.shapes.filter(s => s.name === 'trestle'), own('oak-dark', () => MAT.wood({ axis: 'y', light: [0.45, 0.3, 0.17], dark: [0.25, 0.15, 0.08] })));
      return g;
    }
    case 'trough': {
      const cm = own('copper', MAT.copper); plainShapes(b.shapes, cm); return g;
    }
    case 'gantry': case 'posts': case 'post': case 'stand': case 'board': case 'block': case 'bellows_base': case 'rod':
    default: {
      // plain shapes: wood grain along each box's longest axis
      for (const s of b.shapes) {
        let mm = mat(s.material ?? b.material);
        if ((s.material ?? b.material) === 'oak' && s.box) { const [hx, hy, hz] = s.box, ax = hx >= hy && hx >= hz ? 'x' : hy >= hz ? 'y' : 'z'; mm = own(`oak-${ax}-${b.name}`, () => MAT.wood({ axis: ax, light: [0.6, 0.41, 0.23], dark: [0.33, 0.2, 0.1] })); }
        const x = shapeMesh(s, mm); if (x) g.add(x);
      }
      return g;
    }
  }
}
// page edges: a block of paper, light and slightly striped
import { mx_noise_float as nz, positionLocal as PL, vec3 as v3 } from 'three/tsl';
function vecPages() { return v3(0.86, 0.82, 0.72).mul(nz(PL.mul(v3(4000, 20, 20))).mul(0.06).add(0.94)); }
