# NEON-001 — Stress test: the A-10 drag in turbulence, at final cost (stand-ins)

**Branch:** `neon/001-stress-a10-drag` · Follow `AGENTS.md` (how a job runs, never-list, hard rules).

## Goal
The heaviest moment of the whole piece, built ugly on purpose but **costing what the finished scene will cost**:
night, just before dawn, over moonlit mountains. A battle-damaged A-10 is plugged into the boom of a KC-135 and
being dragged home through turbulence. Fuel mists from a hole in its wing. Cloud wisps slide between the two jets.
Three camera seats. Everything is a stand-in (rough shapes, CC0 textures); only the **cost** has to be real, so
the owner can soak it on a warm iPhone and we can set the budgets.

## Why
On the last two projects the heaviest moment grew piece by piece and ended over budget. Here we build it first,
measure it, and let the numbers set the budgets (`PLAN.md`, "Budgets").

## Your task
1. **Seats** (`src/main.js`, `VIEWS`, picked with `?view=`):
   - `pod` (default, exists): the boom operator lying in the pod, looking aft and down at the A-10.
     Touch controls stay as they are (`touch.js`); drag-to-look stays off here.
   - `receiver`: the A-10 pilot's eye, looking up and forward at the tanker's belly, tail and boom.
     **Rides with the A-10** (seat offsets in the receiver's frame, so turbulence moves the camera).
     Drag to look (as in the Lancaster), `touch.js` off.
   - `chase`: outside, beside and slightly behind both jets, wide enough to see both whole. Drag to look.
2. **Tanker stand-in** (`src/scene/tanker.js`, split if over 15 KB), in `ctx.plane`: KC-135-sized
   (41 m long, 40 m span, 4 podded engines, tall fin), about **80k triangles**. Belly lights that matter in
   the `receiver` view: the two rows of **pilot director lights** under the forward fuselage, the boom nozzle
   light, red/green wingtips, a white tail light, a red **anti-collision beacon** that flashes.
   All of them glowing emissive (bright enough to bloom), **not** live lights.
3. **A-10 stand-in** (`src/scene/receiver-a10.js`, replaces `starter.js` in `main.js`; leave `starter.js` in
   the repo): A-10-sized (16 m long, 17.5 m span, two engines high on the rear fuselage, twin fins, straight
   wing), about **50k triangles**. Damage: a ragged hole and torn skin on the left wing, one engine dark.
   Receptacle on the **nose, on the centre line just ahead of the canopy**. Formation lights and nav lights as
   glowing emissive. It must provide `ctx.receiver = { group, receptacle, home, offset, gust }` exactly as
   `starter.js` does (read `starter.js` and `boom.js` to see how they are used).
4. **Turbulence**: drive `ctx.receiver.gust` (about 2–3 = rough) and add a matching shudder to the tanker
   and camera (`shake.js` or your own module). Rough but never violent; the boom stays plugged in.
   In `boom.js` add only one thing: `?contact=1` starts **latched** (state `contact`). Use it in every view.
5. **Fuel leak** (`src/scene/leak.js`): a fine mist trailing back from the wing hole, about **2,000 particles**
   (one `Points` draw), lit by nothing (soft, pale, catching the moon).
6. **Cloud** (`src/scene/cloud.js`): keep `night-sky.js` (stars, moon, cloud deck). Add **30–40 soft cloud
   billboards** drifting past between and around the jets at their height (this is the overdraw test: some
   must cover a big part of the screen in every view), plus a thin haze layer near the mountains.
7. **Painted mountains** (`src/scene/terrain.js`): a mountain range about 2–3 km below, filling the lower
   view to the horizon. A height grid of about **130k triangles**, one 2K colour texture painted to look like
   moonlit snow and rock (can be generated in code or a CC0 texture with its credit line), distance fog.
   Optional, only if cheap: real height data (USGS SRTM, public domain) for a strip of eastern Afghanistan.
8. **Materials and lights at final cost:** the two jets use physical materials with **colour, normal and
   roughness maps at 2K** (CC0 worn painted metal from ambientCG or Poly Haven, credit lines in
   `assets/CREDITS.md`). Hard limit for the whole scene: **3 live lights, 1 shadow map (1024²)**: moonlight
   (casts the shadow), the sky fill, and one spare. Everything else is emissive.
9. **Speed test parts:** register each part in `ctx.benchTargets` (see `bench.js` header and `starter.js`):
   `tanker`, `receiver`, `boom` (exists), `leak`, `cloud`, `terrain`.

## Allowed files
- `src/main.js`
- `src/scene/*` (new files; in `boom.js` only the `?contact=1` start)
- `assets/*`
- `review/NEON-001/*`

## Read first (don't change)
- `AGENTS.md`, `PLAN.md`, `src/scene/boom.js`, `src/scene/touch.js`, `src/scene/starter.js`, `src/core/bench.js`

## Budget (phone)
This job **sets** cost on purpose. Whole scene, any view: about **300k triangles**, **≤ 80 draw calls**,
**3 live lights, 1 shadow map**, each `.js` under 15 KB, each asset ≤ 2 MB. Film look stays on.

## Look at it
Run `node tools/serve.mjs`, browser at 844×390. Save to `review/NEON-001/`:
1. `pod.jpg`: `http://localhost:8000/?contact=1` (A-10 below, boom plugged in, mist, cloud, mountains, readout)
2. `receiver.jpg`: `http://localhost:8000/?view=receiver&contact=1` (tanker belly, director lights, boom)
3. `chase.jpg`: `http://localhost:8000/?view=chase&contact=1` (both jets whole)
4. `bench.jpg`: `http://localhost:8000/?bench=short&contact=1` after it finishes (the result line)

## Done when
- All three views open with no console errors and show everything above moving in turbulence, still latched.
- Readout within the budget above in every view; you counted the live lights (say how).
- `?bench=short` lists tanker, receiver, boom, leak, cloud, terrain and shows Copy.
- `node tools/check.mjs NEON-001` prints PASS, `review/NEON-001/SELF-CHECK.md` saved, branch pushed,
  one line "Pushed …" (see AGENTS.md).
