# Night Tanker plan

## Status (15 Dec)
- **Stage 1: feel and stress test.** Done 15 Dec; budgets locked below.
  1. Starter kit: done (engine, film look, speed test, test hub, checks, helper rules).
  2. Touch-control prototype: done; owner says the feel is fine (14 Dec). Rate steering (A) is the default.
     Note for the build: it's hard to tell what to aim at; the story needs to teach it (beat 3, the F-15E).
  3. Stress test: built by Claude with helper agents during the 15 Dec crash push (brief `NEON-001` kept as the spec;
     Neon not used). Three views: `pod`, `receiver`, `chase`; `?contact=1` starts plugged in, `?turb=0..3`.
     Owner's warm soaks (15 Dec, pr 1.5): pod 10.1 ms, receiver 9.3 ms of 26. Chase skipped (same objects).
     Pod interior stand-in added after (`pod.js`, 1 red live light); POD CHECK: 10.2 ms. Budgets locked.
- Decided: phone held **sideways**; **all three jets built in Meshy** (no Sketchfab models), after the stress test.
- Asset list from Scout: project files, `research/scout-001-assets.md`.

## The story (about 5 minutes, can't be failed)
1. Cockpit: night rendezvous, radio calls, receivers' lights appear (pilots seen from behind).
2. Walk aft: red-lit cargo hold, lie down in the boom pod, moonlit peaks below.
3. First contact: an F-15E, an easy one to learn the controls.
4. Receiver's view: cut into the fighter, looking up at the tanker's belly and the boom.
5. The twist: a battle-damaged A-10 leaking fuel; turbulence; stay plugged in and drag it home.
6. Dawn: the A-10 peels off safe.

## Controls
Left thumb steers the boom, right thumb slides the nozzle in and out. The computer flies the receiver, which
drifts. Real boom limits: go outside them and you get an automatic disconnect or a "Breakaway!" call. Forgiving.
Not in it: shooting, real units, close-up crew faces, score, timer.

## Stages
1. Feel and stress test: starter kit, touch prototype (owner says it feels good), heaviest moment at final cost,
   3-minute warm soak in every view, budgets locked below.
2. Research and look: dossier (boom limits, radio calls, lights), shot list and intercom script, concept stills,
   Meshy jets, sound search.
3. Build the six beats on the director, voices.
4. Polish and ship pass.

## Budgets (warm iPhone, locked 30, pr 1.5; locked 15 Dec)
Measured on the owner's warm phone, heaviest moment: pod view 10.1–10.2 ms, receiver view 9.3 ms, of a **26 ms**
frame budget (33 ms is the 30 fps limit; the gap is heat margin). Every brief quotes its line; over budget = fix, not merge.

| System | Budget ms | Measured (pod / receiver view) |
| --- | --- | --- |
| Film look | 3.5 | 0.9–1.3 / 3.3 |
| Tanker | 3.0 | ~0 / 2.6 |
| Receiver jet (A-10 or F-15E) | 2.0 | 1.6 / 0.4 |
| Boom | 0.5 | 0.1 / 0 |
| Pod interior, live lights (3 max), shadow (1 map) | 3.0 | lights 1.8 + shadow 0.8 / 2.4 + 1.3 |
| Mountains | 1.5 | 0.5–1.2 / ~0 |
| Cloud | 1.0 | 0.6–0.7 / 0.4 |
| Fuel mist and effects | 1.0 | 0.8 / 0.3 |
| Spare (heat, sound, Meshy detail, sharper picture) | 10.5 | – |
| **Total** | **26.0** | **10.2 / 9.3** |

Hard limits: 3 live lights, 1 shadow map (1024²), ≤ 80 draws, each `.js` < 15 KB, asset ≤ 2 MB.
Readout triangles count the scene twice (film look's glow pass); about 500k on the readout is fine.

**Where detail goes (owner, 15 Dec):** from the pod you see only the front third or so of the receiver, so
Meshy jets spend triangles on the nose, canopy, receptacle area and wing tops; the rear gets few. The tanker gets
its detail on the belly, boom area and what the receiver view shows. The pod window framing (how much you see)
was settled 15 Dec: owner picked **option B** (`?win=b&fov=56`: eye about 0.42 m from the glass, window about
0.92 m wide, camera 56° vertical; whole receiver in view, panel strip below). Build the real pod to that.
Bold option, to try then: pr 2 for a sharper picture (there's room).

## Engine notes
- From RAF Lancaster: renderer, film look (`post.js` → `film.js`), speed test (`?bench`), auto 30 lock,
  one-tap report, test hub, `check.mjs`, `serve.mjs`, `shoot.mjs`, night sky, camera shake.
- Not copied yet: the director and the voice route (they come over in Stage 3, rewritten for this story).
- Boom prototype: `boom.js` (steering, telescope, contact, limits; approximate KC-135 numbers), `touch.js`
  (left-half floating steering pad, right-half nozzle drag, boom panel, sounds), `starter.js` (drifting stand-in jet).
  `?steer=direct` = thumb sets the boom angle (B); default = thumb sets swing speed (A). `?invert=1` flips up/down.
- Speed test parts: any module adds `ctx.benchTargets.<key> = { object, label }` to be switched off in `?bench`.

## Helper log
| Task | Who | Result |
| --- | --- | --- |
| Stress test parts (tanker, A-10 + mist, mountains + cloud) | 3 Claude helper agents, Claude wired | Done 15 Dec; Claude removed a hinge box blocking the pod view, lightened the boom |
