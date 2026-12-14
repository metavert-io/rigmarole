// The light of the attic over the run, all of it a function of the run's time: two lanterns (warm, steady), the blue of the
// hour before dawn through the curtain, and the sun: it clears the roofs as the curtain is drawn, comes in low and orange
// and grows golden as the morning goes on. With it:
//   - an environment for reflections (copper, brass, glaze, water): a small stand-in of the room (its walls, the bench, the
//     lanterns, the window and its sky, the sunlit patches) made into a prefiltered map, made again into the same target
//     when the light changes, so the metals reflect the room as it is lit;
//   - the sky and the town outside (web/src/sky.js);
//   - shafts of sunlight in the air (three's screen-space god rays through the sun's own shadow map, so the window's frame
//     and the curtain cut them), and dust drifting in them, lit only where the sun reaches.
import * as THREE from 'three/webgpu';
import { float, vec2, vec3, vec4, color, uniform, mix, smoothstep, length, uv, positionLocal, attribute, cameraPosition, normalize, texture, lightShadowMatrix, max, min, sin, pow, dot, mx_noise_vec3, mx_noise_float, exp, Fn, If, Loop, select, rtt, getViewPosition, interleavedGradientNoise, screenCoordinate } from 'three/tsl';
import { gaussianBlur } from 'three/addons/tsl/display/GaussianBlurNode.js';
import * as MAT from './materials.js';
import { createSky } from './sky.js';

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rng = s => { let x = (s * 2654435761) >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; };

export function createLight({ renderer, scene, camera, L, M }) {
  const q = new URLSearchParams(location.search);
  const sunDir = new THREE.Vector3(...L.SUN_DIR);
  // when things happen: the curtain starts to open; the burning glass first sees the sun
  const tc = M.stages.find(s => s.name === 'curtain')?.t ?? 17.8, tEnd = M.seconds;
  // ---- the lights
  const sun = new THREE.DirectionalLight(0xffb070, 1e-4);
  sun.position.copy(new THREE.Vector3(0, 1.3, -0.1).addScaledVector(sunDir, -3)); sun.target.position.set(0, 1.0, 0.05);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.015;
  Object.assign(sun.shadow.camera, { left: -1.6, right: 1.6, top: 1.2, bottom: -1.2, near: 0.5, far: 6 });
  scene.add(sun, sun.target);
  const lantern = new THREE.SpotLight(0xffb070, 5.0, 0, 0.95, 0.75, 1.6);
  lantern.position.set(-0.1, 2.05, 0.55); lantern.target.position.set(-0.05, 0.9, 0.0);
  lantern.castShadow = true; lantern.shadow.mapSize.set(1024, 1024); lantern.shadow.bias = -0.0005; lantern.shadow.normalBias = 0.01; lantern.shadow.radius = 4;
  scene.add(lantern, lantern.target);
  const lanternFill = new THREE.PointLight(0xffa860, 0.8, 6, 2); lanternFill.position.set(-0.1, 1.95, 0.55); scene.add(lanternFill);
  const lantern2 = new THREE.SpotLight(0xffb070, 3.6, 0, 0.9, 0.8, 1.6);
  lantern2.position.set(-0.95, 2.0, 0.5); lantern2.target.position.set(-0.95, 1.0, 0.05);
  lantern2.castShadow = true; lantern2.shadow.mapSize.set(1024, 1024); lantern2.shadow.bias = -0.0005; lantern2.shadow.normalBias = 0.01; lantern2.shadow.radius = 4;
  scene.add(lantern2, lantern2.target);
  const lantern2Fill = new THREE.PointLight(0xffa860, 0.55, 4, 2); lantern2Fill.position.set(-0.95, 1.95, 0.5); scene.add(lantern2Fill);
  // the window's own light: cool before dawn (through the curtain), the bright sky once it is drawn
  const dawn = new THREE.SpotLight(0x6f8cc8, 1.6, 0, 0.95, 1, 1.5); dawn.position.set(0, 1.6, -0.9); dawn.target.position.set(0, 0.9, 0.3); scene.add(dawn, dawn.target);
  const hemi = new THREE.HemisphereLight(0x7080a8, 0x3a2a1c, 0.3); scene.add(hemi);
  // the lanterns themselves, glowing
  {
    const g = new THREE.Group(), bm = MAT.brass();
    const glass = new THREE.MeshStandardNodeMaterial({ color: 0x3a2a18, roughness: 0.2, emissive: 0xffa040, emissiveIntensity: 2.2 });
    const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.14, 8, 1, true), glass); cage.material.side = THREE.DoubleSide;
    g.add(cage); g.add(new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.06, 8), bm).translateY(0.1)); g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.06, 0.02, 8), bm).translateY(-0.08));
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, bar = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.14, 5), bm); bar.position.set(Math.cos(a) * 0.056, 0, Math.sin(a) * 0.056); g.add(bar); }
    const flameM = new THREE.MeshBasicNodeMaterial({ color: 0xffd090 }); flameM.colorNode = color(0xffc070).mul(6);
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8).scale(1, 1.8, 1), flameM));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.003, 6, 16), bm); ring.position.y = 0.15; g.add(ring);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.5, 6), MAT.iron()); chain.position.y = 0.42; g.add(chain);
    g.position.set(-0.1, 2.05, 0.55); scene.add(g);
    const g2 = g.clone(); g2.position.set(-0.95, 2.0, 0.5); scene.add(g2);
  }
  // ---- outside
  const sky = createSky({ L }); scene.add(sky.group);

  // ---- the environment: the room in small, lit as the real one is, made into a prefiltered map
  const E = { wall: uniform(new THREE.Color()), floor: uniform(new THREE.Color()), win: uniform(new THREE.Color()), curtain: uniform(new THREE.Color()), patch: uniform(new THREE.Color()), lamp: uniform(new THREE.Color()) };
  const env = new THREE.Scene();
  const basic = u => { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.colorNode = u; return m; };
  const room = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.9, 3.2), basic(E.wall)); room.position.set(0, 1.45, 1.0); room.material.side = THREE.BackSide; env.add(room);
  const floorM = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 3.2).rotateX(-Math.PI / 2), basic(E.floor)); floorM.position.set(0, 0.01, 1.0); env.add(floorM);
  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.76, 0.06, 0.85), basic(E.floor.mul(1.6))); bench.position.set(0, 0.87, 0); env.add(bench);
  const winM = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.8), basic(E.win)); winM.position.set(0, 1.5, L.WALL_Z - 0.17); env.add(winM);
  const curtainM = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.86), basic(E.curtain)); curtainM.position.set(0, 1.5, L.WALL_Z + 0.04); env.add(curtainM);
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.5).rotateX(-Math.PI / 2), basic(E.patch)); patch.position.set(0.15, 0.905, 0.15); env.add(patch);
  for (const p of [[-0.1, 2.05, 0.55], [-0.95, 2.0, 0.5]]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), basic(E.lamp)); l.position.set(...p); env.add(l); }
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envTarget = null, envKey = '';
  function makeEnv(key) {
    if (key === envKey) return;
    envKey = key;
    envTarget = pmrem.fromScene(env, 0.02, 0.05, 20, { size: 128, position: new THREE.Vector3(0.1, 1.15, 0.1), renderTarget: envTarget });
  }

  // ---- shafts in the air, and dust in them (made once the sun's shadow map exists)
  const S = { k: uniform(0), col: uniform(new THREE.Color(0xffb070)), t: uniform(0) };
  let motes = null;
  function makeMotes() {
    if (motes || !sun.shadow.map?.depthTexture) return;
    const N = 2200, r = rng(41), seed = new Float32Array(N * 4);
    // (in a box over the bench under the window, where the shafts fall)
    for (let i = 0; i < N; i++) seed.set([-0.55 + r() * 1.4, 0.92 + r() * 1.05, -0.6 + r() * 1.45, r()], i * 4);
    const geo = new THREE.PlaneGeometry(1, 1); geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const sd = attribute('seed'), drift = mx_noise_vec3(vec3(sd.w.mul(97), S.t.mul(0.05), sd.w.mul(13))).mul(0.05).add(vec3(0, S.t.mul(-0.0015), 0));
    const centre = sd.xyz.add(drift);
    const toCam = normalize(cameraPosition.sub(centre)), right = normalize(vec3(toCam.z, 0, toCam.x.negate())), up = normalize(right.cross(toCam).negate());
    const size = float(0.0007).add(sd.w.mul(0.0011));
    m.positionNode = centre.add(right.mul(positionLocal.x.mul(size))).add(up.mul(positionLocal.y.mul(size)));
    // lit only where the sun reaches it (its shadow map), and glinting as it turns
    const sc = lightShadowMatrix(sun).mul(vec4(centre, 1)), c3 = sc.xyz.div(sc.w), coord = vec3(c3.x, c3.y.oneMinus(), c3.z);
    const inBox = c3.x.greaterThan(0).and(c3.x.lessThan(1)).and(c3.y.greaterThan(0)).and(c3.y.lessThan(1));
    const lit = select(inBox, texture(sun.shadow.map.depthTexture, coord.xy).compare(coord.z), float(0));
    const glint = pow(sin(sd.w.mul(60).add(S.t.mul(sd.w.mul(3).add(1.5))).mul(1)).mul(0.5).add(0.5), 6).mul(0.8).add(0.2);
    const soft = exp(length(uv().sub(0.5)).mul(length(uv().sub(0.5))).mul(-28));
    m.colorNode = S.col.mul(lit).mul(glint).mul(soft).mul(S.k).mul(2.4);
    motes = new THREE.InstancedMesh(geo, m, N); motes.frustumCulled = false; motes.renderOrder = 12; scene.add(motes);
  }

  // ---- the picture: the shafts of sunlight in the air. Each pixel's line of sight through the attic is marched (half
  // resolution, a static jitter): air is lit where the sun reaches it (its shadow map: the window's frame, the curtain and
  // the machine cut the shafts) and only within the beam the window lets in (traced back along the sun to the glass), and
  // it scatters forward (brighter looking toward the sun). Blurred, added in the sun's colour.
  const camWorld = uniform(camera.matrixWorld), camProjInv = uniform(camera.projectionMatrixInverse);
  function post(sp, col) {
    if (q.has('norays') || !sun.shadow.map?.depthTexture) return col;
    const depthTex = sp.getTextureNode('depth'), W = L.WINDOW, zg = L.WALL_Z - 0.16, SD = vec3(...L.SUN_DIR);
    const shadowTex = sun.shadow.map.depthTexture, shadowM = lightShadowMatrix(sun);
    const vol = Fn(() => {
      const d = depthTex.sample(uv()).r, vp = getViewPosition(uv(), d, camProjInv), wp = camWorld.mul(vec4(vp, 1)).xyz;
      const ro = camWorld.mul(vec4(0, 0, 0, 1)).xyz, seg = wp.sub(ro), len = length(seg), rd = seg.div(max(len, 1e-5));
      // (the march only where the shafts can be: a box over the bench under the window)
      const lo = vec3(-0.9, 0.88, zg), hi = vec3(1.5, 1.95, 1.6), inv = vec3(1).div(rd.add(vec3(1e-6)));
      const t0 = lo.sub(ro).mul(inv), t1 = hi.sub(ro).mul(inv), tn = min(t0, t1), tf = max(t0, t1);
      const a = max(max(tn.x, tn.y), max(tn.z, 0)), b = min(min(tf.x, tf.y), min(tf.z, len));
      const sum = float(0).toVar();
      If(b.greaterThan(a), () => {
        const N = 40, jit = interleavedGradientNoise(screenCoordinate), step = b.sub(a).div(N);
        Loop(N, ({ i }) => {
          const P = ro.add(rd.mul(a.add(step.mul(float(i).add(jit)))));
          // within the window's beam: back along the sun to the glass, inside the opening
          const back = P.z.sub(zg).div(SD.z), Q = P.sub(SD.mul(back));
          const inBeam = back.greaterThan(0).and(Q.x.greaterThan(W.x[0])).and(Q.x.lessThan(W.x[1])).and(Q.y.greaterThan(W.y[0])).and(Q.y.lessThan(W.y[1]));
          const sc = shadowM.mul(vec4(P, 1)), c3 = sc.xyz.div(sc.w);
          const lit = texture(shadowTex, vec2(c3.x, c3.y.oneMinus())).compare(c3.z);
          // (dust: thicker here and there, drifting)
          const dust = mx_noise_float(P.mul(9).add(vec3(0, S.t.mul(0.02), 0))).mul(0.35).add(0.75);
          sum.addAssign(select(inBeam, lit.mul(dust), float(0)).mul(step));
        });
      });
      // forward scattering: brighter looking toward the sun (Henyey-Greenstein, g 0.3; capped, so the window seen against the
      // sun is hazed, not blotted out)
      const cosT = dot(rd, SD.negate()), g = 0.3, phase = float((1 - g * g) / (4 * Math.PI)).div(pow(float(1 + g * g).sub(cosT.mul(2 * g)), 1.5)).mul(4 * Math.PI);
      return vec4(vec3(sum.mul(min(phase, 2.2))), 1);
    })();
    const rt = rtt(vol, null, null, { resolutionScale: 0.5 });
    const blurred = gaussianBlur(rt, null, 1.5);
    return col.add(vec4(blurred.rgb.mul(S.col).mul(S.k).mul(0.3), 0));
  }

  // ---- over the run
  const C = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, k)));
  function update(t, open, o = {}) {
    // the night giving way (0 to 1 by the time the curtain opens), the sun's height over the roofs, the morning after
    const dawnK = Math.min(1, 0.12 + 0.88 * Math.pow(Math.max(0, t) / tc, 1.4)), sunK = sstep(tc - 2.5, tc + 1.2, t), dayK = 0.8 * sstep(tc + 0.5, tEnd - 1, t);
    sky.U.dawn.value = dawnK; sky.U.sun.value = sunK; sky.U.day.value = dayK;
    // the sun: in only as far as the curtain lets it (its shadow does the rest), low and orange to golden
    const sunCol = C(0xff8a3a, 0xffd49a, dayK / 0.8);
    sun.color.copy(sunCol); sun.intensity = Math.max(1e-4, 7.5 * sunK * (0.55 + 0.45 * dayK / 0.8));
    // the window's light: blue through the curtain before dawn; warm from the sky once it is open
    dawn.color.copy(C(0x6f8cc8, 0xffc8a0, sunK * open)); dawn.intensity = (0.5 + 1.4 * dawnK) * (1 - 0.6 * open) + 2.2 * open * sunK;
    hemi.color.copy(C(0x6878a8, 0xd8c0a0, open * sunK)); hemi.intensity = 0.25 + 0.15 * dawnK + 0.35 * open * sunK;
    // the curtain, lit from behind: the blue before dawn, warm as the sun comes up behind it
    if (o.curtain) { o.curtain.emissive.copy(C(0x2a3a62, 0xff8a40, sunK)); o.curtain.emissiveIntensity = (0.2 + 0.25 * dawnK + 0.6 * sunK) * (1 - open); }
    // shafts and dust: the sun's colour, as strong as the sun that comes in
    S.col.value.copy(sunCol); S.k.value = 0.9 * sunK * Math.min(1, open * 1.4); S.t.value = t;
    // the environment: the room's stand-in lit to match, made again when that has changed enough to see
    const lamp = 30, wall = 0.2 + 0.03 * dawnK + 0.35 * open * sunK * (0.6 + dayK);
    E.wall.value.copy(C(0x8a6a4a, 0xd8b890, open * sunK)).multiplyScalar(wall);
    E.floor.value.copy(C(0x6a4a30, 0xa07850, open * sunK)).multiplyScalar(wall * 0.8);
    E.win.value.copy(C(0x0c1630, 0x3a2a50, dawnK)).lerp(new THREE.Color(0xffd0a0), sunK * 0.8).multiplyScalar(0.25 + 3.5 * sunK * (0.6 + dayK));
    E.curtain.value.copy(C(0x2a3450, 0xd08050, sunK)).multiplyScalar((0.08 + 0.5 * sunK) * (1 - open)); curtainM.scale.x = Math.max(0.02, 1 - open); curtainM.position.x = 0.45 * open;
    E.patch.value.copy(sunCol).multiplyScalar(2.2 * sunK * open);
    E.lamp.value.setRGB(1.0, 0.62, 0.3).multiplyScalar(lamp);
    makeEnv([dawnK, sunK, dayK, open].map(v => Math.round(v * 12)).join(','));
    if (!motes && o.frame > 2) makeMotes();
  }
  // (made now, at the hour before dawn, so the materials made after this can take it: see materials.js's withEnv)
  update(0, 0);
  MAT.setEnv(envTarget.texture);
  return { sun, lanterns: [lantern, lantern2], sky, update, post, ready: () => !!sun.shadow.map?.depthTexture, env: () => envTarget.texture, U: { sky: sky.U, shaft: S } };
}
