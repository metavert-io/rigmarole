// The machine's sound, made from the run (daedala/sound): every recorded hit struck as the two materials and shapes would
// ring (Hertz's contact time on the bodies' modes, louder for harder hits), the string crackling as it burns, the bellows'
// gust, water pouring, sand running, the bell at the end; and the room: a candle's quiet, then birds when the sun is in.
// Silent until the visitor presses start (browsers hold audio until a gesture), with a mute toggle.
import { createSoundscape, createImpactBank, crackle, fallingWater, noise, bellStrike, birdSong, hear } from 'daedala/sound';

const SHAPES = { ball: ['sphere', 0.016], wball: ['sphere', 0.06], domino: ['bar', [0.05, 0.025, 0.008]], book: ['plate', [0.24, 0.16, 0.03]], channel: ['bar', [0.4, 0.03, 0.006]], helix: ['bar', [0.3, 0.003, 0.003]], seesaw: ['bar', [0.23, 0.028, 0.01]], weight: ['block', [0.05, 0.03, 0.05]], bellows_top: ['plate', [0.24, 0.12, 0.01]], boat: ['block', [0.07, 0.03, 0.02]], trip: ['plate', [0.044, 0.036, 0.003]], trough: ['plate', [0.36, 0.07, 0.004]], jug: ['shell', 0.08], pot: ['shell', 0.08], bucket: ['shell', 0.1], pan: ['disc', 0.1], scale: ['plate', [0.11, 0.09, 0.006]], carriage: ['bar', [0.036, 0.018, 0.018]], bell: ['shell', 0.052], shield: ['disc', 0.048] };
const shapeOf = (M, name) => { const b = M.bodies.find(x => x.name === name || name.startsWith(x.name + '.')), k = b?.look?.kind ?? name; return SHAPES[k] ?? SHAPES[name] ?? ['block', 0.05]; };

export function createAudio(M) {
  let ctx = null, scape = null, bank = null, on = false, muted = false, lastT = 0;
  const hits = M.hits.filter(h => h.speed > 0.05 && h.J > 3e-4).sort((a, b) => a.t - b.t);
  const fuse = M.fuses ?? {}, regions = Object.fromEntries((M.regions ?? []).map(r => [r.name, r]));
  const bellHit = hits.find(h => (h.a === 'carriage' && h.b === 'bell') || (h.b === 'carriage' && h.a === 'bell'));
  const stage = Object.fromEntries(M.stages.map(s => [s.name, s]));
  function start() {
    if (ctx) { ctx.resume(); return; }
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    scape = createSoundscape(ctx); bank = createImpactBank({ sampleRate: ctx.sampleRate, variants: 3 });
    const sr = ctx.sampleRate;
    scape.loop('crackle', crackle({ sampleRate: sr, seconds: 3, rate: 18, size: 0.5 }).samples);
    scape.loop('pour', fallingWater({ sampleRate: sr, seconds: 4, flow: 0.00005, drop: 0.08, width: 0.02 }).samples);
    scape.loop('sand', noise(sr, 3, 'pink', 5));
    scape.loop('gust', noise(sr, 3, 'pink', 9));
    scape.loop('room', noise(sr, 4, 'brown', 2), { gain: 0.012 });
    scape.birds = [0, 1, 2].map(k => birdSong({ sampleRate: sr, seed: 3 + k }).samples).filter(b => b?.length);
    scape.bell = bellStrike({ sampleRate: sr, diameter: 0.052, thickness: 0.0018, material: 'bell-metal', seconds: 5 }).samples;
    scape.chime = bellStrike({ sampleRate: sr, diameter: 0.09, thickness: 0.0024, material: 'bell-metal', seconds: 6, seed: 4 }).samples;
    on = true; scape.setOn(!muted, 1.0);
  }
  const between = (t, a, b) => t >= a && t <= b;
  function update(t, listener, speed = 1) {
    if (!scape) { lastT = t; return; }
    const forward = t >= lastT && t - lastT < 0.5;
    if (forward) {
      for (const h of hits) {
        if (h.t <= lastT || h.t > t) continue;
        const [sa, za] = shapeOf(M, h.a), [sb, zb] = shapeOf(M, h.b);
        const s = bank.get({ a: h.ma, b: h.b === 'scenery' || h.b === 'bench' ? 'scenery' : h.mb, speed: h.speed, mass: h.mass, shape: sa, size: za, shapeB: sb, sizeB: zb });
        const where = hear({ at: h.at, size: 0.3, level: 1 }, listener);
        scape.play(s.samples, { gain: Math.min(1.2, 0.35 * s.gain * where.gain * 4), pan: where.pan, cutoff: where.cutoff, rate: speed < 0.9 ? 0.92 : 1 });
      }
      if (bellHit && bellHit.t > lastT && bellHit.t <= t) { scape.play(scape.bell, { gain: 0.8 }); scape.play(scape.chime, { gain: 0.45, when: 0.35 }); }
      // birds now and then once the sun is in
      const sunT = stage.curtain?.t ?? 1e9;
      if (t > sunT + 1 && Math.floor(t / 3.7) !== Math.floor(lastT / 3.7)) { const b = scape.birds[Math.floor(t / 3.7) % 3]; if (b?.length) scape.play(b, { gain: 0.06, pan: Math.sin(t) * 0.6, cutoff: 6000 }); }
    }
    // the continuous sounds, by what is happening at t
    const lit = (f) => fuse[f] && between(t, fuse[f].lit, fuse[f].parted >= 0 ? fuse[f].parted : 1e9);
    scape.set('crackle', { gain: (lit('string') || lit('thread')) ? 0.35 : 0 }, 0.05);
    const wr = regions.water, tr = regions.tea, sr = regions.sand;
    const pouring = (wr && between(t, wr.start + 0.1, wr.start + 2.2)) || (tr && between(t, tr.start, tr.start + 4.2));
    scape.set('pour', { gain: pouring ? 0.25 : 0 }, 0.1);
    scape.set('sand', { gain: sr && between(t, sr.start + 0.1, sr.start + 3.5) ? 0.05 : 0, cutoff: 3500 }, 0.15);
    const bel = stage.bellows; scape.set('gust', { gain: bel && between(t, bel.t, bel.t + 0.5) ? 0.3 : 0, cutoff: 1200 }, 0.04);
    lastT = t;
  }
  return {
    start, update, get on() { return on; }, get muted() { return muted; },
    setMuted(m) { muted = m; if (scape) scape.setOn(!m, 0.3); },
  };
}
