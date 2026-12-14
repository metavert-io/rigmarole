// Rigmarole's machine: one run of the whole contraption on Daedala's machine op, with a check for every stage (it started,
// in order, in its window, and did what it should) and the whole sequence.
import { graph } from 'daedala';
import { buildMachine } from './layout.ts';

export default graph('machine', g => {
  const seconds = g.param('seconds', { type: 'number', default: 27, min: 1, max: 200, doc: 'How long the run is simulated (s).' });
  const couple = g.param('couple', { type: 'bool', default: true, doc: 'Run the water and sand on the GPU (false: their stand-ins).' });
  const m = buildMachine();
  // the terracotta pot, broken into pieces the machine glues together until the wrecking ball strikes
  const pot = m.bodies.find(b => b.name === 'pot');
  const potMesh = g.generate('pot_shell', { params: { at: pot.at, ...pot.look }, code: ({ kit, params }) => {
    const { h, rTop, rBot, t, at } = params;
    return kit.lathe([[0, 0], [rBot, 0], [rTop, h], [rTop - t, h], [rBot - t, t], [0, t]], 20, { mat: 'terracotta' }).move(at[0], at[1], at[2]);
  } });
  const potPieces = g.fracture('pot_pieces', potMesh, { count: 16, seed: 7 });
  const run = g.machine('run', [potPieces], {
    // (the parts' poses recorded at 120 a second: the pot's shards spin fast enough that a page blending 60 a second would
    // cut chords through their arcs, into the iron ball and the bench, in slow motion above all)
    seconds, couple, rate: 960, fps: 60, trackFps: 120, iterations: 12, out: '../web/public/data/run',
    events: { hit: 2e-4, gap: 0.04, from: 0.1 },
    ...m,
  });
  for (const s of m.stages) g.assert(`stage_${s.name}`, run, { expect: `detail.machine.stages.${s.name}.ok == 1`, values: [`detail.machine.stages.${s.name}.t`, `detail.machine.stages.${s.name}.done`] });
  if (couple) {
    // the tea ends in the cup, and is never anywhere but in it or on its way down from the spout (a drip at most)
    // the sand never strays from the hopper, its stream and the bucket, but for a few grains
    // the water is in the jug, falling, or in the cup: never spilt but for a few drops
    g.assert('water_stays', run, { expect: 'detail.machine.regions.water.outsideMax <= 0.03', values: ['detail.machine.regions.water.outsideMax', 'detail.machine.regions.water.outsideAt', 'detail.machine.measures.cup_litres.final'] });
    g.assert('sand_stays', run, { expect: 'detail.machine.regions.sand.outsideMax <= 0.03', values: ['detail.machine.regions.sand.outsideMax', 'detail.machine.regions.sand.outsideAt', 'detail.machine.measures.bucket_kg.final'] });
    g.assert('tea_in_cup', run, { expect: ['detail.machine.measures.teacup_litres.fraction >= 0.97', 'detail.machine.regions.tea.outsideMax <= 0.02'], values: ['detail.machine.measures.teacup_litres.fraction', 'detail.machine.measures.teacup_litres.final', 'detail.machine.regions.tea.outsideMax', 'detail.machine.regions.tea.outsideAt'] });
  }
  // nothing passes through anything: the run's own interpenetration audit (edition 2), every part, the cloth, the ropes, the
  // water's and sand's particles, at every recorded pose and halfway between
  g.assert('nothing_passes_through', run, { expect: 'detail.machine.penetration.ok == 1', values: ['detail.machine.penetration.worst', 'detail.machine.penetration.failing'] });
  g.assert('sequence', run, { expect: ['detail.machine.sequence.ordered == 1', 'detail.machine.sequence.complete == 1'], values: ['detail.machine.sequence.ok', 'detail.machine.sequence.firstFailed'] });
});
