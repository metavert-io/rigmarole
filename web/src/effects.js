// The things that glow, smoke and fly: the candle's flame and its light, a string burning (its ember, sparks and smoke),
// the sun's focused spot under the burning glass, shafts of sunlight with dust in them, steam off the urn and the tea,
// and confetti at the end. Every effect is a pure function of the run's time, so scrubbing backward shows what was there.
import * as THREE from 'three/webgpu';
import { Fn, float, vec2, vec3, vec4, color, uv, uniform, time, mix, smoothstep, length, max, min, sin, cos, mx_noise_float, positionLocal, positionWorld, cameraPosition, normalize, dot, abs, exp, attribute, instanceIndex, hash, fract, pow } from 'three/tsl';

const rng = s => { let x = (s * 2654435761) >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; };

// ---------------------------------------------------------------- a candle flame: a billboard teardrop, flickering
export function createFlame({ at, height = 0.034, width = 0.011 }) {
  const U = { t: uniform(0), on: uniform(1), lean: uniform(0) };
  const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const p = uv().sub(vec2(0.5, 0.0)), y = p.y, flick = mx_noise_float(vec3(U.t.mul(7), 0.3, 0.1)).mul(0.08);
  // the teardrop: widest a third of the way up, pointed at the top; blue at the root, yellow-white in the body
  const halfW = smoothstep(0.0, 0.25, y).mul(float(1).sub(smoothstep(0.25, 1.0, y)).mul(0.9).add(0.1)).mul(0.5);
  const d = abs(p.x.add(y.mul(y).mul(flick.add(U.lean)))).div(max(halfW, 1e-3));
  const body = float(1).sub(smoothstep(0.55, 1.0, d)).mul(smoothstep(0.0, 0.06, y)).mul(float(1).sub(smoothstep(0.85, 1.0, y)));
  const core = float(1).sub(smoothstep(0.0, 0.5, d)).mul(smoothstep(0.08, 0.3, y)).mul(float(1).sub(smoothstep(0.5, 0.85, y)));
  const blue = float(1).sub(smoothstep(0.0, 0.18, y)).mul(float(1).sub(smoothstep(0.3, 1.0, d)));
  const c = color(0xff7a1a).mul(body).add(color(0xffe6a8).mul(core.mul(1.6))).add(color(0x3050ff).mul(blue.mul(0.8)));
  m.colorNode = c.mul(U.on).mul(3.2);
  m.opacityNode = body.max(blue).mul(U.on);
  const s = new THREE.Sprite(m); s.center.set(0.5, 0.0); s.scale.set(width * 2.2, height, 1); s.position.set(...at); s.renderOrder = 10;
  const light = new THREE.PointLight(0xffa04a, 0.6, 3.5, 2); light.position.set(at[0], at[1] + height * 0.5, at[2]);
  const halo = new THREE.Sprite(new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const q = uv().sub(0.5), r = length(q); halo.material.colorNode = color(0xff9040).mul(exp(r.mul(r).mul(-28)).mul(0.25)).mul(U.on); halo.scale.set(0.16, 0.16, 1); halo.position.set(at[0], at[1] + height * 0.45, at[2]);
  const g = new THREE.Group(); g.add(s, halo, light);
  return { group: g, U, light, update(t, on = 1) { U.t.value = t; U.on.value = on; const f = 0.85 + 0.15 * Math.sin(t * 17.3) * Math.sin(t * 6.1 + 1) + 0.05 * Math.sin(t * 41); light.intensity = 0.16 * f * on; } };
}

// ---------------------------------------------------------------- soft puffs (smoke, steam): instanced billboards whose life is a
// function of time; `sources` say where and when puffs are born
export function createPuffs({ count = 120, color: col = 0xd8d4cc, size = [0.01, 0.05], rise = 0.05, life = 2.5, opacity = 0.18, spread = 0.01, drift = [0.006, 0, 0.002] }) {
  const U = { t: uniform(0) };
  const geo = new THREE.PlaneGeometry(1, 1);
  const born = new Float32Array(count), seeds = new Float32Array(count), origin = new Float32Array(count * 3);
  geo.setAttribute('born', new THREE.InstancedBufferAttribute(born, 1)); geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 1)); geo.setAttribute('org', new THREE.InstancedBufferAttribute(origin, 3));
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const b = attribute('born'), sd = attribute('seed'), o = attribute('org'), age = U.t.sub(b), a = age.div(life);
  const alive = a.greaterThan(0).and(a.lessThan(1));
  const sz = mix(float(size[0]), float(size[1]), a.sqrt());
  const wob = vec3(mx_noise_float(vec3(sd.mul(17), age.mul(0.7), 0)), 0, mx_noise_float(vec3(sd.mul(23), age.mul(0.7), 5))).mul(spread).mul(age);
  const centre = o.add(vec3(drift[0], rise, drift[2]).mul(age)).add(wob);
  // face the camera: positions in the plane built from the view direction
  const toCam = normalize(cameraPosition.sub(centre)), right = normalize(vec3(toCam.z, 0, toCam.x.negate())), up = normalize(right.cross(toCam).negate());
  m.positionNode = centre.add(right.mul(positionLocal.x.mul(sz))).add(up.mul(positionLocal.y.mul(sz))).mul(alive.select(1, 0)).add(alive.select(vec3(0), vec3(0, -100, 0)));
  const r = length(uv().sub(0.5)).mul(2), soft = float(1).sub(smoothstep(0.2, 1.0, r)).mul(mx_noise_float(vec3(uv().mul(3), sd.mul(9))).mul(0.4).add(0.8));
  m.colorNode = color(col);
  m.opacityNode = soft.mul(smoothstep(0, 0.12, a)).mul(float(1).sub(smoothstep(0.55, 1.0, a))).mul(opacity);
  const mesh = new THREE.InstancedMesh(geo, m, count); mesh.frustumCulled = false; mesh.renderOrder = 9;
  let n = 0;
  return {
    mesh, U,
    // schedule puffs along [t0, t1] at a rate (per second) from a point (or a function of time giving one)
    emit(t0, t1, rate, at, seed = 1) {
      const r = rng(seed), dt = 1 / rate;
      for (let t = t0; t < t1 && n < count; t += dt * (0.6 + r() * 0.8)) {
        const p = typeof at === 'function' ? at(t) : at;
        born[n] = t; seeds[n] = r(); origin.set([p[0] + (r() - 0.5) * 0.004, p[1], p[2] + (r() - 0.5) * 0.004], n * 3); n++;
      }
      for (let k = n; k < count; k++) born[k] = -1e6;
      geo.attributes.born.needsUpdate = true; geo.attributes.seed.needsUpdate = true; geo.attributes.org.needsUpdate = true;
    },
    update(t) { U.t.value = t; },
  };
}

// ---------------------------------------------------------------- a glowing spot: an ember on a burning string, the sun's focus
export function createGlow({ at, size = 0.02, color: col = 0xff8a30, strength = 2.5 }) {
  const U = { on: uniform(0), pulse: uniform(1) };
  const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const r = length(uv().sub(0.5)).mul(2);
  m.colorNode = color(col).mul(exp(r.mul(r).mul(-9)).add(exp(r.mul(r).mul(-60)).mul(3))).mul(U.on).mul(U.pulse).mul(strength);
  const s = new THREE.Sprite(m); s.position.set(...at); s.scale.set(size, size, 1); s.renderOrder = 11;
  return { sprite: s, U, set(on, pulse = 1) { U.on.value = on; U.pulse.value = pulse; } };
}

// ---------------------------------------------------------------- sparks off a burning string: short streaks falling, by time
export function createSparks({ at, t0, t1, count = 60, seed = 3 }) {
  const r = rng(seed), list = [];
  for (let k = 0; k < count; k++) list.push({ t: t0 + r() * (t1 - t0), v: [(r() - 0.5) * 0.25, 0.05 + r() * 0.25, (r() - 0.5) * 0.25], life: 0.25 + r() * 0.4 });
  const geo = new THREE.SphereGeometry(0.0009, 4, 3);
  const m = new THREE.MeshBasicNodeMaterial({ color: 0xffb050 });
  m.colorNode = color(0xffc070).mul(4);
  const mesh = new THREE.InstancedMesh(geo, m, count); mesh.frustumCulled = false;
  const M4 = new THREE.Matrix4();
  return {
    mesh,
    update(t) {
      list.forEach((s, k) => {
        const a = t - s.t;
        if (a < 0 || a > s.life) { M4.makeScale(0, 0, 0); mesh.setMatrixAt(k, M4); return; }
        const x = at[0] + s.v[0] * a, y = at[1] + s.v[1] * a - 4.9 * a * a, z = at[2] + s.v[2] * a, sc = 1 - a / s.life;
        M4.makeScale(sc, sc, sc).setPosition(x, y, z); mesh.setMatrixAt(k, M4);
      });
      mesh.instanceMatrix.clearUpdateRanges(); mesh.instanceMatrix.addUpdateRange(0, count * 16); mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------- confetti: paper squares thrown up at the end, falling with drag
export function createConfetti({ at, t0, count = 320, seed = 11 }) {
  const r = rng(seed), list = [], cols = [0xe8c35a, 0xd35a4a, 0x4a8ad3, 0x6ab86a, 0xf0e6d0, 0xc070c0];
  for (let k = 0; k < count; k++) {
    const a = r() * Math.PI * 2, up = 1.1 + r() * 1.4, out = 0.3 + r() * 0.8;
    list.push({ v: [Math.cos(a) * out, up, Math.sin(a) * out * 0.7 + 0.15], spin: [r() * 20, r() * 20, r() * 20], c: cols[k % cols.length], delay: r() * 0.08 });
  }
  const geo = new THREE.PlaneGeometry(0.009, 0.006);
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.6 });
  const mesh = new THREE.InstancedMesh(geo, m, count); mesh.frustumCulled = false; mesh.castShadow = false;
  const C = new THREE.Color(); list.forEach((s, k) => mesh.setColorAt(k, C.set(s.c)));
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
  // falling with linear drag k: v(t) = v0 e^-kt + g/k (e^-kt - 1) (terminal speed g/k, about 0.6 m/s for paper squares)
  const k = 16, g = 9.81;
  return {
    mesh,
    update(t) {
      list.forEach((s, i) => {
        const a = t - t0 - s.delay;
        if (a < 0) { M4.makeScale(0, 0, 0); mesh.setMatrixAt(i, M4); return; }
        const e = Math.exp(-k * a), f = (1 - e) / k;
        const y = Math.max(0.905, at[1] + s.v[1] * f - (g / k) * (a - f));
        P.set(at[0] + s.v[0] * f, y, at[2] + s.v[2] * f);
        E.set(s.spin[0] * a, s.spin[1] * a, s.spin[2] * a); Q.setFromEuler(E); S.setScalar(y <= 0.906 ? 0.9 : 1);
        M4.compose(P, Q, S); mesh.setMatrixAt(i, M4);
      });
      mesh.instanceMatrix.clearUpdateRanges(); mesh.instanceMatrix.addUpdateRange(0, count * 16); mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------- a shaft of light: an additive box along the sun's path, with dust
export function createShaft({ from, dir, length: len = 1.6, width = 0.35, height = 0.4, strength = 0.06 }) {
  const U = { k: uniform(0), t: uniform(0) };
  const geo = new THREE.BoxGeometry(width, height, len); geo.translate(0, 0, len / 2);
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const p = positionLocal, along = p.z.div(len), edge = float(1).sub(smoothstep(0.25, 0.5, max(abs(p.x).div(width), abs(p.y).div(height))));
  const motes = smoothstep(0.82, 0.95, mx_noise_float(positionWorld.mul(90).add(vec3(0, U.t.mul(0.05), 0)))).mul(0.8);
  m.colorNode = color(0xffc888).mul(edge.mul(float(1).sub(along.mul(0.7))).mul(float(strength).add(motes.mul(0.12)))).mul(U.k);
  const mesh = new THREE.Mesh(geo, m); mesh.position.set(...from);
  mesh.lookAt(new THREE.Vector3(from[0] + dir[0], from[1] + dir[1], from[2] + dir[2])); mesh.renderOrder = 8; mesh.castShadow = false;
  return { mesh, U };
}

// a cone of focused light from the lens to its spot
export function createBeam({ from, to, r0 = 0.04 }) {
  const U = { k: uniform(0) };
  const d = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]), L = d.length();
  const geo = new THREE.ConeGeometry(r0, L, 32, 1, true); geo.translate(0, -L / 2, 0); geo.rotateX(Math.PI);
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  m.colorNode = color(0xffd8a0).mul(0.12).mul(U.k);
  const mesh = new THREE.Mesh(geo, m); mesh.position.set(...from);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); mesh.renderOrder = 8;
  return { mesh, U };
}
