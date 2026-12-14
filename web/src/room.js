// The attic: a floor of pine boards, plaster walls under a sloping roof with oak rafters, a dormer window at the back (the
// sky and the town beyond it are web/src/sky.js), the long oak workbench, a shelf of jars and books, a few things hung on the wall. Everything
// casts and takes shadows, so the sun comes in only where the window and the curtain let it.
import * as THREE from 'three/webgpu';
import { float, vec3, color, mix, smoothstep, positionWorld, positionLocal, normalize, dot, uniform, pow, max, mx_noise_float, mx_fractal_noise_float, uv, length, vec2 } from 'three/tsl';
import * as MAT from './materials.js';

const box = (w, h, d, m, at, o = {}) => { const x = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); x.position.set(...at); x.castShadow = o.cast ?? true; x.receiveShadow = true; if (o.rot) x.rotation.set(...o.rot); return x; };

export function buildRoom({ L, U }) {
  const g = new THREE.Group(); g.name = 'room';
  const Y = L.BENCH_Y, W = L.WINDOW, WZ = L.WALL_Z;
  // ---- floor: boards along x, each its own grain
  const floorM = MAT.wood({ axis: 'x', light: [0.5, 0.35, 0.21], dark: [0.38, 0.25, 0.14], ring: 0.012 });
  for (let k = 0; k < 14; k++) { const z = -1.2 + k * 0.17; const b = box(5, 0.02, 0.165, floorM, [0.2, -0.01, z]); g.add(b); }
  // ---- plaster walls: back (round the window), sides, and the roof sloping down toward you
  const plaster = new THREE.MeshStandardNodeMaterial({ roughness: 0.95 });
  plaster.colorNode = mix(color(0xd9cfbd), color(0xb9ab92), smoothstep(-0.4, 0.6, mx_fractal_noise_float(positionWorld.mul(3.5), 4, 2, 0.5))).mul(mx_noise_float(positionWorld.mul(40)).mul(0.04).add(0.98));
  const top = 2.45, t = 0.08;
  g.add(box(W.x[0] + 2.4, top, t, plaster, [(W.x[0] - 2.4) / 2, top / 2, WZ - t / 2]));
  g.add(box(2.4 - W.x[1], top, t, plaster, [(W.x[1] + 2.4) / 2, top / 2, WZ - t / 2]));
  g.add(box(W.x[1] - W.x[0], W.y[0], t, plaster, [0, W.y[0] / 2, WZ - t / 2]));
  g.add(box(W.x[1] - W.x[0], top - W.y[1], t, plaster, [0, (top + W.y[1]) / 2, WZ - t / 2]));
  // the dormer's reveal: the window sits back in the wall's depth
  const reveal = 0.18;
  g.add(box(0.05, W.y[1] - W.y[0], reveal, plaster, [W.x[0] - 0.025, (W.y[0] + W.y[1]) / 2, WZ - reveal / 2]));
  g.add(box(0.05, W.y[1] - W.y[0], reveal, plaster, [W.x[1] + 0.025, (W.y[0] + W.y[1]) / 2, WZ - reveal / 2]));
  g.add(box(W.x[1] - W.x[0] + 0.1, 0.05, reveal, plaster, [0, W.y[1] + 0.025, WZ - reveal / 2]));
  const sillM = MAT.wood({ axis: 'x', light: [0.66, 0.46, 0.27], dark: [0.38, 0.24, 0.12] });
  g.add(box(W.x[1] - W.x[0] + 0.12, 0.03, reveal + 0.06, sillM, [0, W.y[0] - 0.015, WZ - reveal / 2 + 0.03]));
  for (const x of [-2.4, 2.4]) g.add(box(t, top, 2.6, plaster, [x, top / 2, WZ + 1.3]));
  // the roof: a sloping ceiling with rafters
  const roofM = new THREE.MeshStandardNodeMaterial({ roughness: 0.95 }); roofM.colorNode = plaster.colorNode.mul(0.85);
  const roof = box(4.9, 0.05, 2.4, roofM, [0, top + 0.55, WZ + 1.0], { rot: [-0.42, 0, 0] }); g.add(roof);
  const rafterM = MAT.wood({ axis: 'z', light: [0.42, 0.28, 0.15], dark: [0.24, 0.14, 0.07] });
  for (let k = -5; k <= 5; k++) g.add(box(0.07, 0.11, 2.4, rafterM, [k * 0.46, top + 0.49, WZ + 1.0], { rot: [-0.42, 0, 0] }));
  g.add(box(4.8, 0.12, 0.12, rafterM, [0, top - 0.06, WZ + 0.06]));

  // ---- the window: a frame of painted wood, six panes of old glass (a little wavy)
  const frameM = new THREE.MeshPhysicalNodeMaterial({ color: 0xe7dcc6, roughness: 0.6 });
  const wz = WZ - reveal + 0.02, fw = 0.035;
  g.add(box(W.x[1] - W.x[0], fw, 0.04, frameM, [0, W.y[0] + fw / 2, wz]));
  g.add(box(W.x[1] - W.x[0], fw, 0.04, frameM, [0, W.y[1] - fw / 2, wz]));
  for (const x of [W.x[0] + fw / 2, 0, W.x[1] - fw / 2]) g.add(box(fw, W.y[1] - W.y[0], 0.04, frameM, [x, (W.y[0] + W.y[1]) / 2, wz]));
  for (const y of [W.y[0] + (W.y[1] - W.y[0]) / 3, W.y[0] + 2 * (W.y[1] - W.y[0]) / 3]) g.add(box(W.x[1] - W.x[0], 0.018, 0.03, frameM, [0, y, wz]));
  const glassM = new THREE.MeshPhysicalNodeMaterial({ color: 0xffffff, roughness: 0.05, transmission: 1, transparent: true, opacity: 0.12, ior: 1.52, thickness: 0.003 });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(W.x[1] - W.x[0], W.y[1] - W.y[0]), glassM); pane.position.set(0, (W.y[0] + W.y[1]) / 2, wz - 0.005); pane.castShadow = false; g.add(pane);

  // (outside: the sky and the town are web/src/sky.js's, made with the light)

  // ---- the bench: a thick oak top on legs, an apron, a shelf underneath
  const topM = MAT.wood({ axis: 'x', light: [0.66, 0.46, 0.28], dark: [0.52, 0.34, 0.19], ring: 0.011, gloss: true });
  const B = L.BENCH, bw = B.x[1] - B.x[0], bd = B.z[1] - B.z[0];
  for (let k = 0; k < 5; k++) { const z0 = B.z[0] + (k / 5) * bd; g.add(box(bw, B.thick, bd / 5 - 0.001, topM, [0, Y - B.thick / 2, z0 + bd / 10])); }
  const legM = MAT.wood({ axis: 'y', light: [0.55, 0.37, 0.2], dark: [0.32, 0.2, 0.1] });
  for (const x of [B.x[0] + 0.08, B.x[1] - 0.08, 0]) for (const z of [B.z[0] + 0.06, B.z[1] - 0.06]) g.add(box(0.075, Y - B.thick, 0.075, legM, [x, (Y - B.thick) / 2, z]));
  g.add(box(bw - 0.1, 0.1, 0.025, legM, [0, Y - B.thick - 0.05, B.z[1] - 0.02]));
  g.add(box(bw - 0.16, 0.025, bd - 0.12, legM, [0, 0.18, (B.z[0] + B.z[1]) / 2]));
  // things under the bench: a crate, a coil of rope, a watering can's cousin
  const crateM = MAT.wood({ axis: 'x', light: [0.62, 0.48, 0.32], dark: [0.4, 0.3, 0.18] });
  for (const [x, z] of [[-0.9, 0.05], [0.7, -0.1]]) { const c = new THREE.Group(); for (let k = 0; k < 4; k++) c.add(box(0.34, 0.05, 0.26, crateM, [0, 0.03 + k * 0.06, 0])); c.position.set(x, 0.19, z); g.add(c); }
  const rope = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 10, 32), MAT.cord(0xb59a6a)); rope.rotation.x = Math.PI / 2; rope.position.set(-0.2, 0.22, 0.05); rope.castShadow = true; g.add(rope);

  // ---- the shelf on the left wall above the bench: jars, books, a tin
  const shelfM = MAT.wood({ axis: 'x', light: [0.6, 0.42, 0.24], dark: [0.35, 0.22, 0.11] });
  const sy = 1.62, sx0 = -1.35, sx1 = -0.55;
  g.add(box(sx1 - sx0, 0.025, 0.2, shelfM, [(sx0 + sx1) / 2, sy, WZ + 0.1]));
  for (const x of [sx0 + 0.05, sx1 - 0.05]) g.add(box(0.02, 0.12, 0.15, shelfM, [x, sy - 0.07, WZ + 0.075], { rot: [0, 0, 0] }));
  const jarM = new THREE.MeshPhysicalNodeMaterial({ color: 0xcfe0d0, roughness: 0.08, transmission: 0.9, transparent: true, opacity: 0.6, thickness: 0.004 });
  const fills = [0x8a5a2a, 0xd8b070, 0x5a6a3a, 0xa06040];
  for (let k = 0; k < 4; k++) {
    const x = sx0 + 0.12 + k * 0.1, hgt = 0.11 + (k % 2) * 0.03;
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, hgt, 20), jarM); jar.position.set(x, sy + 0.0125 + hgt / 2, WZ + 0.1); g.add(jar);
    const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, hgt * 0.6, 20), MAT.paint(fills[k])); fill.position.set(x, sy + 0.0125 + hgt * 0.3, WZ + 0.1); fill.castShadow = true; g.add(fill);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.012, 20), MAT.brass()); lid.position.set(x, sy + 0.0125 + hgt + 0.006, WZ + 0.1); lid.castShadow = true; g.add(lid);
  }
  const bookCols = [0x5a2a20, 0x2a3a4a, 0x3a4a2a, 0x6a4a2a, 0x4a2a3a];
  for (let k = 0; k < 5; k++) { const hgt = 0.17 + (k * 37 % 5) * 0.012, th = 0.028 + (k % 3) * 0.006; const bk = box(th, hgt, 0.13, MAT.leather(bookCols[k]), [sx1 - 0.25 + k * 0.034, sy + 0.0125 + hgt / 2, WZ + 0.09], { rot: [0, 0, k === 4 ? -0.18 : 0] }); g.add(bk); }

  // ---- on the right wall: a framed drawing of a contraption and a hank of string on a nail
  // (a backing board against the wall, the drawing 3 mm proud of it, and a moulding round it standing 6 mm further out:
  // no two faces share a depth, so nothing fights over which is in front)
  const frameWood = MAT.wood({ axis: 'x', light: [0.35, 0.22, 0.12], dark: [0.2, 0.12, 0.06] }), FX = 0.95, FY = 1.78, FW = 0.33, FH = 0.25;
  g.add(box(FW, FH, 0.006, frameWood, [FX, FY, WZ + 0.003]));
  const drawing = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.22), new THREE.MeshStandardNodeMaterial({ map: blueprintTex(), roughness: 0.9 })); drawing.position.set(FX, FY, WZ + 0.009); g.add(drawing);
  for (const [w, h, x, y] of [[FW, 0.018, FX, FY + FH / 2 - 0.009], [FW, 0.018, FX, FY - FH / 2 + 0.009], [0.018, FH - 0.036, FX - FW / 2 + 0.009, FY], [0.018, FH - 0.036, FX + FW / 2 - 0.009, FY]])
    g.add(box(w, h, 0.012, frameWood, [x, y, WZ + 0.012]));
  return g;
}

function blueprintTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 376;
  const g = c.getContext('2d');
  g.fillStyle = '#e9dfc6'; g.fillRect(0, 0, 512, 376);
  g.strokeStyle = 'rgba(60,50,40,0.8)'; g.lineWidth = 2;
  // a contraption sketched in pencil: a ramp, a wheel, a lever, a weight on a string
  g.beginPath(); g.moveTo(40, 80); g.lineTo(220, 150); g.stroke();
  g.beginPath(); g.arc(260, 170, 30, 0, Math.PI * 2); g.stroke();
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; g.beginPath(); g.moveTo(260, 170); g.lineTo(260 + Math.cos(a) * 30, 170 + Math.sin(a) * 30); g.stroke(); }
  g.beginPath(); g.moveTo(300, 260); g.lineTo(470, 220); g.stroke(); g.beginPath(); g.moveTo(385, 240); g.lineTo(385, 300); g.stroke();
  g.beginPath(); g.moveTo(440, 60); g.lineTo(440, 160); g.stroke(); g.strokeRect(425, 160, 30, 34);
  g.setLineDash([4, 6]); g.beginPath(); g.moveTo(120, 112); g.quadraticCurveTo(200, 40, 300, 130); g.stroke(); g.setLineDash([]);
  g.fillStyle = 'rgba(60,50,40,0.7)'; for (let k = 0; k < 30; k++) g.fillRect(30 + k * 15, 340 + Math.sin(k) * 3, 10, 1.5);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
