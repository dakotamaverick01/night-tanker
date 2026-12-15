# Night Tanker plan

## Status (14 Dec)
- **Stage 1: feel and stress test.** In progress.
  1. Starter kit: done (engine, film look, speed test, test hub, checks, helper rules).
  2. Touch-control prototype: done; owner says the feel is fine (14 Dec). Rate steering (A) is the default.
     Note for the build: it's hard to tell what to aim at; the story needs to teach it (beat 3, the F-15E).
  3. Stress test: built by Claude with helper agents during the 15 Dec crash push (brief `NEON-001` kept as the spec;
     Neon not used). Three views: `pod`, `receiver`, `chase`; `?contact=1` starts plugged in, `?turb=0..3`.
     Owner's warm soaks (15 Dec, pr 1.5): pod 10.1 ms, receiver 9.3 ms of 26. Chase skipped (same objects).
     Pod interior stand-in added after (`pod.js`, +31 draws, 1 red live light); one quick POD CHECK left, then budgets.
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

## Budgets (warm iPhone, locked 30)
To be set after the Stage 1 soak. Frame budget 26 ms warm (Lancaster figure, to be confirmed).
Stress scene cost (headless, per pass): tanker 83k tris, A-10 52k, mountains 131k, cloud 2 draws, mist 1 draw;
about 41 draws. The readout shows triangles about doubled because the film look draws the scene twice
(main pass + glow occluder pass): judge triangles against that.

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
