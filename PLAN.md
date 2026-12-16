# Night Tanker plan

## Status (15 Dec)
- **Stage 1: feel and stress test.** Done 15 Dec. Touch feel OK (rate steering A); warm soaks pod 10.2 ms,
  receiver 9.3 ms of 26; budgets locked below. Lesson kept: the story must teach what to aim at (beat 3).
- **Also done:** script + shot list (`reference/script/`), research dossier, sound and voice tests, Meshy jets.
- **Stage 2: build it** (approved 15 Dec). Step 1 done: Meshy jets in (pod 75 draws); pod window B default.
- **Stage A look (AAA plan) done 16 Dec**: target frames matched (~74%), outside cuts, title card A (moonlit,
  `assets/ui/`, `tools/title.py`), clean pod screen A (status on the pod lamps; readout, Copy and slider only with
  `?bench`, `?test`, `?debug` or `?perf=1`), close-up jet detail (soot, oil, seam dirt, heat tint; 0 draws).
  Heaviest view pod+storm 76 draws, est. ~12.2 ms of the 18 ms aim. Handoff: project files `stageA/HANDOFF.md`.
- **Stage B story and camera (AAA plan) built 16 Dec**, waiting on one phone story run: cold open (beat 0: Tusk 45's
  mayday in black, `limp` shot of him alone in the storm, title smash, "Two hours earlier", moon shot), Tusk's arc in
  voice (banter while you walk aft, fear and "talk me in" after the breakaway), the storm and the one-tap floodlight
  reveal in beat 5, the ending (wing rock and peel-off in a wide sunrise shot, gold, black, Warden's last line,
  title) and the end card. Owner's run fixes (16 Dec): ground moves in every shot, level cockpit, no hold ghost, small
  stars, beat 4 = outside shot of the F-15E falling away (replay cut), receivers bank in on curves, wave close-up cut.
  Letterbox bars on every cut scene. Trimmed to about 6 minutes: read-backs 1b, 1e, 4c, 5c, 5f, 5h, 5m, 5r cut, some
  lines shortened, beat 3 offload 25 s. `?story&auto` (test) helps every contact at once for timing runs.
- **Step 3 (the story) started 15 Dec alongside step 2** (owner's call): `?story` plays all six beats end to end
  (`src/story/`), stand-in Kokoro voices one file per line (`tools/voices.py`, swap when the owner picks).
- Decided: phone held **sideways**; **all three jets from Meshy**; beat 4 replays the player's own beat-3 contact.
- Decided: pod window **option B** (`?win=b&fov=56`: eye ~0.42 m from the glass, window ~0.92 m wide, camera 56°
  vertical; whole receiver in view, panel strip below). The real pod is built to that.

## The story (about 5 and a half minutes, can't be failed)
1. Cockpit: night rendezvous, radio calls, receivers' lights appear (pilots seen from behind).
2. Walk aft: red-lit cargo hold, lie down in the boom pod, moonlit peaks below. One tap lowers the boom.
3. First contact: an F-15E, an easy one to learn the controls.
4. Receiver's view: inside the F-15E looking up, a replay of the contact you just flew.
5. The twist: a battle-damaged A-10 leaking fuel; turbulence; scripted breakaway; toggles locked, drag him home.
6. Dawn: you slide the nozzle out, the A-10 peels off safe. One outside shot, fade to the title.

Controls: left thumb steers the boom, right thumb slides the nozzle. The computer flies the receiver, which
drifts. Forgiving: after ~25 s without contact the nozzle is helped in. Not in it: shooting, real units,
close-up crew faces, score, timer.

## Stages
1. **Feel and stress test.** Done.
2. **Build it** (now): the real pod, the three jets, the night world, and the six beats playable end to end.
3. **Polish and ship:** fix the owner's notes from the full run, title and end card, share link.

### Stage 2 steps
Each step ends with something to see. Don't start a step until the one before is merged.
Owner's part: pick sounds and voices, OK the stills on **one review page per step**, two phone tests in all.

**Step 1. Jets and pod window** (Claude, medium usage; partly running)
- Claude: pod window mock-up still (owner OKs the framing); the three Meshy 3D jets (Claude drives Meshy,
  owner OKs one still of each), trimmed to the triangle rule below, squeezed to ≤ 2 MB each, swapped in for
  the stand-ins. Done when all three sit in the stress scene inside their budget lines (headless numbers).

**Step 2. The places** (Neon, three lanes at once, no shared files; Claude light: briefs and reviews)
- `NEON-002` real boom pod from the mock-up: couches, chin rest, boom panel with gauges and lamps, gloved hands.
- `NEON-003` the night world: painted peaks, moon, cloud deck, the sky going from night to dawn, a far runway.
- `NEON-004` cockpit (beat 1) and cargo hold (beat 2): **dark, cheap, one look pass each**. Darkness does the
  work; red night lights and glowing screens, no detail you can't see.
- Each lane: mock-up still first (push 1, owner OKs on the step's review page), then in the scene (push 2).
- Tanker lights (director lights, belly floods, nozzle light) go in NEON-003's lane as a third push if room.
- **Phone test 1** (~2 min, `?bench=quick`, pr 2): every view in one go. If pr 2 fits, it stays (sharper).

**Step 3. The story** (Claude, heavy usage; Neon one lane; Scout one check)
- Claude: the director from RAF Lancaster, rewritten for six beats (cuts, fades, subtitles, on-screen hints);
  the beat logic (pre-contact, contact, fuel count, slip-out and retry, scripted breakaway, toggles locked,
  final disconnect); the beat-4 replay (records the boom each frame); voices (Kokoro, the owner's picks) and
  sounds placed. A worst-ms-per-beat line on the run report, so the full run doubles as the warm soak.
- `NEON-005` sound bed: engines, wind, boom hydraulics and clunks, radio squelch, mixed in the scene (≤ 0.5 ms).
- `QA-001` (Scout): plays the whole run at 844×390 on the computer, checks every beat against the shot list
  (timing, lines, hints, no errors), screenshots per beat. Claude checks its claims against the pictures.
- **Phone test 2:** one full run (5 and a half minutes) with note boxes on a review page. That ends Stage 2.

### Scope guard (Claude pushes back on anything else mid-stage)
- No new beats, lines or views. Brass 32 refuels off-screen. One outside shot only (the end).
- Cockpit and hold get one look pass each, never a second in Stage 2.
- New ideas go in **Parked**, decided between stages.

### Parked
- A low-detail tier for older phones. Second look pass on cockpit or hold.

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
Cockpit and hold are separate views (cuts): each may use the pod-interior line plus spare, ≤ 26 ms warm.
**Triangle rule:** from the pod only the front third of the receiver shows, so the jets spend triangles on nose,
canopy, receptacle and wing tops; the rear gets few. The tanker spends them on belly, boom and tail underside.

## Engine notes
- Story: `src/story/director.js` (screen, voices, per-beat timing on the report), `beats.js` (the six beats as
  generators: `yield` seconds or a wait-until), `replay.js` (beat 4), `lines.js` (every line; id = voice file).
  `?story&beat=N` jumps to a beat. Views switch at run time with `ctx.setView`; `ctx.receiver.setJet('f15e'|'a10')`.
- From RAF Lancaster: renderer, film look (`post.js` → `film.js`), speed test (`?bench`), auto 30 lock,
  one-tap report, test hub, `check.mjs`, `serve.mjs`, `shoot.mjs`, night sky, camera shake. Director: step 3.
- Jets: `tools/jets.mjs` turns the Meshy files into `assets/jets/*.glb` (turned, sized, placed, rear simplified,
  ~0.6–0.8 MB); `jet-load.js` loads them, "Tap to begin" waits. `?jet=f15e` swaps the receiver (default A-10).
- - Boom: `boom.js` (steering, telescope, contact, limits), `touch.js` (left steer pad, right nozzle drag),
  `starter.js` (drifting stand-in jet). `?steer=direct` = option B; `?invert=1` flips up/down.
- Speed test parts: any module adds `ctx.benchTargets.<key> = { object, label }` to be switched off in `?bench`.

## Helper log
| Task | Who | Result |
| --- | --- | --- |
| Stress test parts (tanker, A-10 + mist, mountains + cloud) | 3 Claude helper agents, Claude wired | Done 15 Dec; Claude removed a hinge box blocking the pod view, lightened the boom |
| NEON-004 dark cockpit + cabin behind the seats | Neon | Done 15 Dec, passed review: cockpit 38-42 draws (one 50 straight back, exterior objects); Claude proposed a closer jump-seat camera to the story |
