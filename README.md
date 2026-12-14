# Rigmarole

![An attic workbench in the first sun: the curtain half drawn back from the window, a beam of sunlight across the bench, and a chain-reaction machine along it: wooden rails and a brass wire helix, a pennant up its mast, a copper urn steaming over a teacup, a line of fallen dominoes and a book, a candle, and a hopper and bucket](media/attic.jpg)

A chain-reaction machine of twenty-six stages on an inventor's attic bench, made with [Daedala](https://github.com/metavert-io/daedala) and played back in three.js WebGPU. It is the hour before dawn, and the machine's job is to make a cup of tea, but it cannot finish without the sun: halfway through it draws the curtain back, and the sunrise, through a burning glass, lights the last fuse. Every stage is simulated, in one run of Daedala's `machine` op: rigid bodies on Rapier with hinges, ropes over pulleys and onto drums, gears, fuses and bellows, with cloth, water and sand coupled to them frame by frame. Two Daedala features carry it: the project is written against **edition 2** of Daedala's defaults, where collisions and containment are on, and its parts **collide as they are drawn**, so what you see is what collided.

https://github.com/user-attachments/assets/6859133e-77fc-402c-8cbb-60a7b3074085

**See it live** at [metavert.io/3dweb/rigmarole](https://metavert.io/3dweb/rigmarole), in a browser with WebGPU.

**The run:** you press the bell-push and twenty-six stages follow, each set off by the one before: a steel ball down three rails and a brass helix, a seesaw, dominoes growing into an old book, a candle under a string, an iron weight on a pair of bellows, a toy boat sailing a trough, a wrecking ball through a terracotta pot, a jug pouring into a balance, sand running into a bucket, a gear train drawing the curtain, the sun through a burning glass, an urn's tap, a full teacup on a little scale, and a pennant running up its mast to ring a bell. A directed camera follows it stage by stage, slows down for the quick moments and ends on the whole bench; there are captions, a step counter, a timeline to scrub, a free camera, and sound made from the run's own hits.

**What you see is what collides.** Every part is drawn from the same pieces the machine makes its colliders from (a turned cup, a gear's teeth, the helix's wires and the posts that hold it). The cloth and the ropes collide with the parts both ways: the curtain sweeps round the urn, the halyard runs over its sheaves, a cut string falls and dangles. The water and the sand are kept out of everything, and every run is audited for anything passing through anything. The run is baked once and played back, so it never stalls, and the scene checks that each stage starts after the one before, within its window, and does what it should.

## What is simulated

All of it in the bake, in one run of 27 seconds (the bell rings at 20.3 s):

| # | Stage | How |
|---|---|---|
| 1 | The bell-push lifts the gate | a rule moves a kinematic gate |
| 2 | A steel ball down three zig-zag rails | rolling with rolling resistance (a torque from the contact force), continuous collision |
| 3 | Round a brass wire helix | the ball in a banked cage of four brass wires (about 500 capsules, drawn as the tubes they are), on three posts that stand clear of the line it comes in and goes out along |
| 4 | Down a brass drop tube into the seesaw's cup; it pitches its domino onto the line | a hinge with limits and Coulomb friction; the tube takes the ball however it comes off the chute's end wall |
| 5 | Sixteen dominoes in a curve | rigid bodies |
| 6 | Growing dominoes, up to an old book | rigid bodies, momentum handed up |
| 7 | The book flicks aside the brass shield over the candle | a hinge |
| 8 | The flame burns through the cotton string | a fuse: the string heated by the flame's gas (lumped heating) to its ignition point, then burning through |
| 9 | The iron weight drops onto the bellows | a rope cut, a falling body |
| 10 | The bellows blow | the wedge's volume, the jet by continuity, the air's back-pressure as an implicit damper in the hinge |
| 11 | The jet fills a little square sail; the boat crosses the trough and bumps the trip | cloth on the mast, its pull back on the boat; the hull floats (Archimedes on a grid of slabs) |
| 12 | The trip lets a wrecking ball go | a pendulum on a rope that only pulls |
| 13 | It smashes a terracotta pot | the pot cut into sixteen Voronoi pieces (`fracture`), glued until a contact pushes harder than the glue holds; the shards kept out of the ball, the bench and each other, and recorded 120 times a second so their spin plays back true in slow motion |
| 14 | It knocks a copper jug back on its cradle | the jug turns on knuckles round the cradle's axle, between brass brackets; a dashpot (drawn: a brass cylinder and its piston rod) slows it as it tips, to its stop; a lid over the front keeps the water from slopping out, and a sight glass in each side shows its level going down |
| 15 | Water pours into the cup on the balance | liquid on the GPU: the jug and the cup are solids the water moves with, drawn as thick as they are |
| 16 | The balance tips and pulls the hopper's pin | the water's weight on the pan; a beam, pans hanging level on stirrups |
| 17 | Sand runs into the bucket | the material point method on the GPU (grains that pack where they meet and heap at their angle of repose), with the hopper, the gate and the bucket, of 3 mm copper as they are drawn, as moving solids that take the sand's push |
| 18 | The bucket sinks on its rope | a rope over two wheels onto a drum, held by the drum's friction until the sand outweighs it; the bucket rides between two guide rods |
| 19 | The drum turns a train of brass gears | gear ratios held each step, a fly governing the speed |
| 20 | The train winds a cord that draws the curtain | cloth on sliding rings, gathered in pleats, pushed along as it is drawn, sweeping round the urn |
| 21 | The sun reaches a burning glass, which focuses it on a thread | a fuse lit by a flux: the lens's area of low sun into a spot 1.6 mm across |
| 22 | The thread parts and the urn's tap lever drops | a hinge |
| 23 | Hot water runs into the teacup | liquid on the GPU from a jet at the speed the urn's head gives (Torricelli), falling as it drains, into a tapered cup whose solids are the cone the china is drawn round |
| 24 | The full cup sinks the little scale | a counterweighted hinge |
| 25 | The weight falls and the pennant runs up its mast | an Atwood machine on a halyard over two sheaves; the pennant clipped along its hoist to a dowel on the carriage, flying clear of the mast and the bell |
| 26 | At the top it rings the bell | contact events; confetti |

In the page: the candle flame, smoke from the string and the thread, steam off the urn and the tea, the ripples on the trough (a wave equation run over the boat's track and the bellows' jet when the page loads), the sun's shafts through the window, and the sound.

The checks (`npm test`, 32 of them) run the machine and assert, for every stage, that it started after the one before, within its window, and finished (the ball reached the cup, the string parted, the balance tipped, the flag rose), and that the whole sequence is complete and in order. They also check that the water, the sand and the tea stay where they belong (in their vessels or falling between them: at least 97 % of the tea ends in the cup, and none of the three ever has more than a few per cent anywhere else), and the run's own interpenetration audit (Daedala's, at edition 2) checks, at every frame and halfway between, that no part passes into another, no cloth or rope into a part, and no water or sand into anything by more than 3 mm; the few pairs made to touch (a pin in its bracket, wheels in mesh) are declared in `scenes/layout.ts`, each with why. Daedala's own tests hold the machine to known answers: a pendulum's period, an Atwood machine's acceleration and tension, a ball rolling down an incline at 5/7 g sin θ, rolling resistance, gear ratios, a weight unwinding a drum, a string's heating time, sand draining a silo at a steady rate by Beverloo's law, a bucket of sand pressing with exactly its weight, and a loose cloud of sand settling to its packed density.

## Daedala features used

- **Edition 2** (`"edition": 2` in `daedala.json`): the machine collides as it is drawn (`daedala/solvers/machine-drawn`: each body's `draw` pieces are both its colliders and the page's geometry), cloth and rope contacts, containment of the water and the sand, continuous collision for the steel ball, the pot's shards kept out of what they meet, and the interpenetration audit (`detail.machine.penetration`); the parts' tracks are recorded at 120 a second (`trackFps`).
- **Ops in its scenes:** `machine` (the whole run on `daedala/solvers/machine`: bodies, joints, ropes, gears, fuses, bellows, triggers, rules and stages, with cloth, liquid and sand coupled), `fracture` (the pot's pieces, drawn as their own fractured surfaces), `generate` (the pot, turned with `kit.lathe`), `assert`.
- **Coupled in the run:** `daedala/solvers/cloth` (with moving pins, their pull back on the bodies, and pleats), `daedala/solvers/liquid` (bodies as solids, jets), `daedala/solvers/mpm` with `daedala/solvers/mpm-bodies` (moving colliders that take the push).
- **Played back in the page:** `daedala/tracks` (every part's pose at any time), `daedala/cache` (the water's and sand's particles), `daedala/solvers/liquid-surface` (the water and the sand drawn as surfaces), `daedala/solvers/machine-drawn` (the parts, drawn from the pieces they collided as).
- **In the page:** `daedala/director` (the camera), `daedala/sound` (impacts from the run's hits by material, shape and speed; the bell; crackle, water, birds), `daedala/nodes/wood` (every board's grain), `daedala/perf` (dynamic resolution).

## Pictures

![The attic before dawn: the curtain closed, the bench lit by lanterns, the dominoes standing and the machine waiting](media/before-dawn.jpg)

Before dawn: the machine waiting.

![A steel ball rolling round a brass wire helix beside the wooden rails](media/helix.jpg)

The brass helix.

![Dominoes growing in size toward an old leather book, a candle and the bellows beyond](media/dominoes.jpg)

Growing dominoes, the book, the candle.

![A candle flame under a taut cotton string, glowing where it burns](media/candle.jpg)

The candle and the string.

![Sand pouring from a copper hopper into a copper bucket](media/sand.jpg)

Sand into the bucket.

![A burning glass in a brass ring beside the copper urn, the drawn-back curtain behind it](media/burning-glass.jpg)

The burning glass.

![Tea running from a copper urn's tap into a teacup on a little brass scale](media/tea.jpg)

Tea.

![The pennant run up its mast by the window, the bell struck, confetti in the air](media/bell.jpg)

The bell.

## Run it

Requirements:

- Node 22.18 or newer;
- a GPU with WebGPU, for the bake in Node and for the page (Chrome or Edge 113+, Safari 26+).

```sh
npm install                       # Daedala comes from github:metavert-io/daedala
npm run daedala -- project trust  # Daedala runs a project's scenes and bakes only once you trust it
npm run bake                      # the run, into web/public/data/run
npm test                          # the scene's checks
npm run dev                       # http://127.0.0.1:5173
```

- `npm run bake` took four and a half minutes in one run from an empty cache (the coupled water and sand, the pot's shards and the audit are most of it), peaking at about 3 GB of memory, and writes 73 MB to `web/public/data/run` (git-ignored): the tracks (17 MB, the parts at 120 poses a second), the water's two caches (37 MB), the sand's (18 MB) and `machine.json` (1 MB: the bodies, stages, hits and events). Daedala's cache (`.daedala/`) stays under 1 MB. Nothing is downloaded besides the npm packages.
- `npm test` runs the scene's 32 checks (one per stage, the whole sequence, where the water, sand and tea went, and the interpenetration audit, which the `machine` op also reports as a check of its own): seconds after a bake (the run comes from the cache), the bake's time otherwise. `npm run audit` prints what the audit found, pair by pair.
- `npm run build` builds the page into `web/dist`.
- To work against a Daedala checkout instead of the installed copy, set `DAEDALA_DIR=/path/to/daedala` for any of these.

In the page:

- Press the bell-push to start. Space pauses; drag the timeline to scrub (the marks are the stages); **Free camera** (or F) lets you look round with the mouse; **Sound** turns it on or off; **Watch it again** at the end plays the run from the start.
- On the computer it was made on, the page runs at about 110 frames a second uncapped (1600 × 900 at twice the pixel density), and `daedala/perf` lowers the resolution when frames run slow.
- Address options: `?t=` (start paused at that second of the run), `?cam=x,y,z,tx,ty,tz` (a free camera there), `?shot` (no interface), `?autoplay`, `?speed=`, `?drops` (draw the water as drops), `?grains` (draw the sand as grains alone), `?norays` (no shafts of sunlight), `?pr=` (pixel ratio), `?exp=` (exposure).
- `debug.html` (dev server only) draws the machine's collision shapes, ropes and particles plainly, with a timeline: what the solver saw.

Tools (`npx playwright install chromium` once, and the dev server running):

- `tools/shot.mjs <url> <out.png> [ms]` and `tools/shots.mjs <url> <dir> <t1,t2,...>`: screenshots, the second at times in the run;
- `tools/sheet.mjs <url> <dir> [count]`: a contact sheet through the directed film (needs ImageMagick's `montage`);
- `tools/perf.mjs <url> [seconds]`: the frame rate with vsync off through the film (median, lowest, highest);
- `tools/flicker.mjs <url> <dir>`: whether anything hung on the walls flickers as the camera moves (needs ImageMagick's `magick`).

In Node, from the baked run: `tools/report.mjs [events|hits]` (the run's stages, events and hits), `tools/track.mjs <t0> <t1> <step> <part...>` (any part's track) and `tools/penetration.mjs` (`npm run audit`).

## Credits

No downloaded assets: no photographs, scans, models or recordings. Every model, material and sound is made by the code in `scenes/` and `web/src/`, and by Daedala. The machine, the attic and everything in it are invented.

## Licence

MIT, Copyright (c) 2026 Metavert LLC: see `LICENSE`.

Made with Daedala and Claude Code.
