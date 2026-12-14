// Outside the window: the sky from the hour before dawn to the morning, and the town against it. The sky is a dome whose
// colour follows the sun under and over the horizon (deep blue overhead, a warm band low toward the sun, the glow and then
// the disc of the sun as it clears the roofs); against it, drawn in a canvas: far hills, a street of roofs with chimney
// stacks and pots and a few lit windows, and a bare tree near the house. Layers at their own distances, so they shift
// against each other as the camera moves. All of it is in the run's time: U.dawn (0 in the night, 1 at sunrise), U.sun (the
// sun's height over the roofs, 0 to 1) and U.day (the morning brightening after it).
import * as THREE from 'three/webgpu';
import { float, vec3, color, mix, smoothstep, positionLocal, normalize, dot, max, pow, uniform, texture, uv, exp, clamp, vec4 } from 'three/tsl';

const rng = s => { let x = (s * 2654435761) >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; };

export function createSky({ L }) {
  const U = { dawn: uniform(0), sun: uniform(0), day: uniform(0) };
  const g = new THREE.Group(); g.name = 'outside';
  const WZ = L.WALL_Z;
  // ---- the dome
  const skyM = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, fog: false, depthWrite: false });
  const dir = normalize(positionLocal), sunDir = vec3(...L.SUN_DIR).negate().normalize();
  const h = dir.y, toSun = max(dot(dir, sunDir), 0);
  // (how much toward the sun's side of the sky: the warm band and the glow are on that side)
  const az = max(dot(normalize(vec3(dir.x, 0, dir.z)), normalize(vec3(sunDir.x, 0, sunDir.z))), 0);
  const zenith = mix(mix(color(0x01030a), color(0x081634), U.dawn), color(0x2a58a0), U.day);
  const mid = mix(mix(color(0x040816), color(0x1a2852), U.dawn), color(0x6088c0), U.day);
  const horizon = mix(mix(color(0x0a0a14), color(0x4a3448), U.dawn), color(0xc8a088), U.day);
  const warm = mix(color(0x2a1208), mix(color(0xc05a28), color(0xf0a860), U.day), max(U.dawn, U.sun));
  let base = mix(horizon, mid, smoothstep(0.0, 0.22, h));
  base = mix(base, zenith, smoothstep(0.18, 0.75, h));
  // the warm band low toward the sun, deeper and higher as it comes up
  const band = exp(max(h, -0.05).mul(-9)).mul(pow(az, 2)).mul(U.dawn.mul(0.9).add(0.1)).mul(U.day.mul(-0.5).add(1));
  const glow = pow(toSun, 16).mul(0.25).add(pow(toSun, 120).mul(1.2)).mul(U.sun);
  const disc = smoothstep(0.99965, 0.9998, toSun).mul(U.sun).mul(40);
  const under = smoothstep(-0.12, 0.0, h);   // (below the horizon: dark, the town hides it anyway)
  skyM.colorNode = base.mul(under.mul(0.8).add(0.2)).mul(0.8).add(warm.mul(band.mul(1.1))).add(color(0xffb060).mul(glow)).add(color(0xfff0d0).mul(disc));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(40, 48, 24), skyM); dome.position.set(0, 1.2, WZ); dome.renderOrder = -10; g.add(dome);

  // ---- the town: canvases with alpha, each a layer at its distance
  const layer = (w, hgt, dist, x0, y0, draw, o = {}) => {
    const c = document.createElement('canvas'); c.width = o.px ?? 2048; c.height = Math.round(c.width * hgt / w);
    const ctx = c.getContext('2d'); draw(ctx, c.width, c.height);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
    const tx = texture(t, uv());
    // (silhouettes: dark, picking up a little of the sky's colour with distance (haze), and in the morning a little light on
    // their faces; lit windows glow until the day is up)
    const haze = float(o.haze ?? 0), lit = tx.a.mul(tx.r.sub(tx.b).max(0).mul(4).clamp(0, 1));
    const dark = mix(mix(color(0x040509), color(0x121420), U.dawn), color(0x2a2826), U.day);
    const hazeC = mix(mix(color(0x0b1024), color(0x2e3048), U.dawn), color(0x9aa2b0), U.day);
    m.colorNode = mix(dark, hazeC, haze).add(color(0xffb060).mul(lit).mul(float(2.2).mul(float(1).sub(U.day))));
    m.opacityNode = tx.a;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, hgt), m); mesh.position.set(x0, y0 + hgt / 2, WZ - dist); mesh.renderOrder = o.order ?? -9;
    g.add(mesh); return mesh;
  };
  // far hills and a line of trees on them
  layer(120, 8, 34, 0, -3.6, (c, W, H) => {
    const r = rng(3); c.fillStyle = '#000'; c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W; x += 4) { const u = x / W; c.lineTo(x, H * (0.62 - 0.12 * Math.sin(u * 7.1 + 0.4) - 0.06 * Math.sin(u * 23 + 1.3) - 0.02 * Math.sin(u * 61))); }
    c.lineTo(W, H); c.fill();
    for (let k = 0; k < 260; k++) { const x = r() * W, u = x / W, y = H * (0.62 - 0.12 * Math.sin(u * 7.1 + 0.4) - 0.06 * Math.sin(u * 23 + 1.3)); const s = 3 + r() * 7; c.beginPath(); c.ellipse(x, y, s * 0.7, s * 1.4, 0, 0, Math.PI * 2); c.fill(); }
  }, { haze: 0.75, order: -9.5, px: 4096 });
  // the street of roofs: pitched roofs, gables, chimney stacks with pots, a few windows lit before dawn
  layer(44, 5, 13, 0, -3.1, (c, W, H) => {
    const r = rng(17), m = W / 44;   // pixels per metre
    const yOf = y => H - y * m;
    c.fillStyle = '#000';
    let x = -0.5;
    const lit = [];
    while (x < 44.5) {
      const w = 3.5 + r() * 4.5, eave = 1.0 + r() * 0.9, ridge = eave + 0.8 + r() * 1.3, gable = r() < 0.3;
      c.beginPath(); c.moveTo(x * m, H);
      c.lineTo(x * m, yOf(eave));
      if (gable) { c.lineTo((x + w / 2) * m, yOf(ridge)); c.lineTo((x + w) * m, yOf(eave)); }
      else { const inset = w * (0.18 + r() * 0.12); c.lineTo((x + inset) * m, yOf(ridge)); c.lineTo((x + w - inset) * m, yOf(ridge)); c.lineTo((x + w) * m, yOf(eave)); }
      c.lineTo((x + w) * m, H); c.closePath(); c.fill();
      // chimney stacks: one or two, each with a row of pots
      for (let s = 0; s < (r() < 0.5 ? 1 : 2); s++) {
        const cx = x + w * (0.2 + r() * 0.6), cw = 0.35 + r() * 0.5, ch = ridge + 0.25 + r() * 0.7;
        c.fillRect((cx - cw / 2) * m, yOf(ch), cw * m, (ch - eave + 0.2) * m);
        c.fillRect((cx - cw / 2 - 0.05) * m, yOf(ch) - 0.08 * m, (cw + 0.1) * m, 0.1 * m);
        const pots = 1 + Math.floor(r() * 3);
        for (let p = 0; p < pots; p++) { const px = cx - cw / 2 + (p + 0.5) * cw / pots, pw = 0.11 + r() * 0.05, ph = 0.22 + r() * 0.18; c.beginPath(); c.moveTo((px - pw / 2) * m, yOf(ch)); c.lineTo((px - pw * 0.35) * m, yOf(ch + ph)); c.lineTo((px + pw * 0.35) * m, yOf(ch + ph)); c.lineTo((px + pw / 2) * m, yOf(ch)); c.fill(); c.fillRect((px - pw * 0.45) * m, yOf(ch + ph) - 0.03 * m, pw * 0.9 * m, 0.04 * m); }
      }
      // a dormer now and then
      if (r() < 0.35) { const dx = x + w * (0.3 + r() * 0.4), dw = 0.7, dy = eave + (ridge - eave) * 0.35; c.fillRect((dx - dw / 2) * m, yOf(dy + 0.75), dw * m, 0.8 * m); c.beginPath(); c.moveTo((dx - dw / 2 - 0.08) * m, yOf(dy + 0.75)); c.lineTo(dx * m, yOf(dy + 1.05)); c.lineTo((dx + dw / 2 + 0.08) * m, yOf(dy + 0.75)); c.fill(); if (r() < 0.6) lit.push([dx - 0.18, dy + 0.15, 0.36, 0.42]); }
      // windows in the walls under the eaves (the walls are below the view mostly; the top row shows)
      for (let k = 0; k < 3; k++) if (r() < 0.28) lit.push([x + w * (0.2 + k * 0.3) - 0.22, eave - 0.85, 0.44, 0.6]);
      // a weather vane on a ridge, once in a while
      if (r() < 0.12) { const vx = x + w / 2; c.fillRect((vx - 0.015) * m, yOf(ridge + 0.6), 0.03 * m, 0.6 * m); c.beginPath(); c.moveTo((vx - 0.3) * m, yOf(ridge + 0.5)); c.lineTo((vx + 0.25) * m, yOf(ridge + 0.55)); c.lineTo((vx + 0.3) * m, yOf(ridge + 0.45)); c.fill(); }
      x += w + (r() < 0.25 ? 0.6 + r() * 1.5 : 0);
    }
    // lit windows: warm, the frame's bars dark across them
    for (const [wx, wy, ww, wh] of lit) {
      c.fillStyle = `rgb(255,${150 + Math.floor(r() * 50)},${60 + Math.floor(r() * 30)})`; c.fillRect(wx * m, yOf(wy + wh), ww * m, wh * m);
      c.fillStyle = '#000'; c.fillRect((wx + ww / 2 - 0.02) * m, yOf(wy + wh), 0.04 * m, wh * m); c.fillRect(wx * m, yOf(wy + wh / 2 + 0.02), ww * m, 0.04 * m);
    }
  }, { haze: 0.18, order: -9.2, px: 4096 });
  // a bare tree beside the house: a trunk and branches drawn by recursion, the finest twigs thin
  layer(12, 12, 9, 3.4, -5.2, (c, W, H) => {
    const r = rng(29), m = W / 12;
    c.strokeStyle = '#000'; c.lineCap = 'round';
    const branch = (x, y, a, len, wdt, depth) => {
      if (depth === 0 || wdt < 0.6) return;
      const x1 = x + Math.cos(a) * len, y1 = y - Math.sin(a) * len;
      c.lineWidth = wdt; c.beginPath(); c.moveTo(x, y);
      const bend = (r() - 0.5) * len * 0.25; c.quadraticCurveTo((x + x1) / 2 + bend, (y + y1) / 2 + bend * 0.3, x1, y1); c.stroke();
      const n = depth > 6 ? 2 : 2 + (r() < 0.5 ? 1 : 0);
      for (let k = 0; k < n; k++) branch(x1, y1, a + (r() - 0.5) * 1.3 + (k - (n - 1) / 2) * 0.35, len * (0.66 + r() * 0.16), wdt * 0.62, depth - 1);
    };
    branch(W * 0.5, H, Math.PI / 2 + 0.06, 3.4 * m, 0.34 * m, 11);
    branch(W * 0.5, H - 2.8 * m, Math.PI / 2 + 0.8, 2.0 * m, 0.14 * m, 9);
  }, { haze: 0.0, order: -9.0, px: 2048 });
  return { group: g, U };
}
