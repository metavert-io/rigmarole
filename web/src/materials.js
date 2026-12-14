// Materials for the attic and the machine, all procedural (TSL): wood with its grain board by board (Daedala's woodGrain),
// brass and copper with a little tarnish and wear, iron, steel, glazed ceramic, terracotta, glass, wax, felt, linen, paper.
import * as THREE from 'three/webgpu';
import { float, vec3, color, positionLocal, positionWorld, normalWorld, mx_noise_float, mx_fractal_noise_float, mix, smoothstep, uniform, abs, dot, clamp, uv } from 'three/tsl';
import { woodGrain } from 'daedala/nodes/wood';

const lin = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
// the room as the shiny things see it (web/src/light.js makes it, a prefiltered map remade as the light changes): given to
// metals, glaze and glass alone, so their reflections are the room's while the plaster and the wood keep the lanterns' light
let ENV = null;
export const setEnv = tex => { ENV = tex; };
export const envTexture = () => ENV;
export const withEnv = (m, k = 1) => { if (ENV) { m.envMap = ENV; m.envMapIntensity = k; } return m; };
let seedCounter = 0.137;
const nextSeed = () => (seedCounter = (seedCounter * 9301 + 0.4927) % 1);

// a wood material whose grain runs along the object's local `axis` ('x', 'y' or 'z'), board by board (each its own seed)
export function wood(o = {}) {
  const ax = o.axis ?? 'x', P = positionLocal, s = float(o.seed ?? nextSeed());
  const along = ax === 'x' ? P.x : ax === 'y' ? P.y : P.z, across = ax === 'x' ? P.z : ax === 'y' ? P.x : P.x, depth = ax === 'y' ? P.z.abs() : P.y.abs();
  const g = woodGrain({ along, across, depth: depth.mul(0.3), seed: s, ring: o.ring ?? 0.0035, light: o.light ?? lin(0xc08a52), dark: o.dark ?? lin(0x7a4a26), knots: o.knots ?? 0.3, aa: true });
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.7, metalness: 0 });
  m.colorNode = g.color.mul(o.tint ?? 1);
  m.roughnessNode = g.rough.mul(o.gloss ? 0.55 : 1);
  return m;
}
// metals: a base colour, a little tarnish in the hollows and wear on the edges, brushed roughness
function metal(base, o = {}) {
  const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 1, roughness: o.rough ?? 0.32 });
  const n = mx_fractal_noise_float(positionWorld.mul(o.scale ?? 38), 3, 2.0, 0.5), t = smoothstep(0.1, 0.6, n);
  m.colorNode = mix(color(base), color(o.tarnish ?? base).mul(0.55), t.mul(o.tarnishAmount ?? 0.35));
  m.roughnessNode = float(o.rough ?? 0.32).add(n.mul(0.12));
  if (o.clearcoat) { m.clearcoat = o.clearcoat; m.clearcoatRoughness = 0.15; }
  return withEnv(m, o.env ?? 1);
}
export const brass = () => metal(0xd9b36a, { tarnish: 0x6f5a2c, rough: 0.28, tarnishAmount: 0.45 });
export const copper = () => metal(0xd0805a, { tarnish: 0x5b3a2c, rough: 0.34, tarnishAmount: 0.5, scale: 25 });
export const iron = () => metal(0x3a3c40, { tarnish: 0x2a1d16, rough: 0.6, tarnishAmount: 0.6, scale: 60 });
export const steel = () => metal(0xc9ced4, { tarnish: 0x8a9098, rough: 0.12, tarnishAmount: 0.15 });

function plain(hex, rough, o = {}) {
  const m = new THREE.MeshPhysicalNodeMaterial({ color: hex, roughness: rough, metalness: 0, ...o });
  return m;
}
export const ceramic = () => { const m = plain(0xf2efe6, 0.18, { clearcoat: 0.8, clearcoatRoughness: 0.08 }); return withEnv(m, 0.8); };
export const terracotta = () => {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.85 });
  const n = mx_fractal_noise_float(positionWorld.mul(80), 3, 2, 0.5);
  m.colorNode = mix(color(0xb5603a), color(0x8e4426), smoothstep(-0.3, 0.4, n));
  return m;
};
export const terracottaInside = () => plain(0x9a5234, 0.95);
export const wax = () => { const m = plain(0xf1e6c8, 0.45, { transmission: 0.0, sheen: 0.4, sheenColor: new THREE.Color(0xffe8c0) }); return m; };
export const felt = (hex = 0x4a2f3d) => plain(hex, 0.95, { sheen: 0.6, sheenColor: new THREE.Color(0x8a6070), sheenRoughness: 0.8 });
export const linen = (hex = 0xd8c9a8) => { const m = plain(hex, 0.9, { side: THREE.DoubleSide, sheen: 0.5, sheenColor: new THREE.Color(0xfff0d8) }); return m; };
export const paper = (hex = 0xe9e0c8) => plain(hex, 0.85, { side: THREE.DoubleSide });
export const leather = (hex = 0x5a2a1c) => plain(hex, 0.6, { clearcoat: 0.2 });
export const glass = () => withEnv(new THREE.MeshPhysicalNodeMaterial({ color: 0xffffff, roughness: 0.02, metalness: 0, transmission: 1, thickness: 0.01, ior: 1.5, transparent: true }));
export const cord = (hex = 0xcbb894) => plain(hex, 0.9);
export const paint = hex => plain(hex, 0.55);

export function byName(name) {
  switch (name) {
    case 'brass': return brass();
    case 'copper': return copper();
    case 'iron': return iron();
    case 'steel': return steel();
    case 'oak': return wood({ light: lin(0xb88452), dark: lin(0x6e4424) });
    case 'birch': return wood({ light: lin(0xe9d2a6), dark: lin(0xbf9e6c), ring: 0.003 });
    case 'pine': return wood({ light: lin(0xd8b27a), dark: lin(0x9a6a38), ring: 0.006 });
    case 'ceramic': return ceramic();
    case 'terracotta': return terracotta();
    case 'wax': return wax();
    case 'felt': return felt();
    case 'paper': return leather(0x4a2418);
    case 'glass': return glass();
    case 'linen': return linen();
    default: return plain(0x888888, 0.6);
  }
}
