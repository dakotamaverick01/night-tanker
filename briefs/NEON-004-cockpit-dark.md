# NEON-004 — Cockpit: darker, moonlit, with the cabin behind the seats

**Branch:** `neon/004-cockpit-dark` · Follow `AGENTS.md` (how a job runs, never-list, hard rules).

## Goal
Beat 1 opens in the KC-135 cockpit at night, from the jump seat behind the two pilots. The owner's verdict on the
first story run: "the cockpit is terrible", and "when you look back over your shoulder you see no plane interior,
just night and mountains". Make it a **dark** cockpit where the moonlit world through the windscreen does the work:
pilots, seats, glareshield and window posts read as near-black silhouettes against the bright moonlit sky and snowy
mountains, the displays and gauges are small dim glows, and looking back over either shoulder shows a dark cabin
(aft bulkhead, crew bunk or curtain, a circuit-breaker panel with a few tiny lit lamps), not open sky.
Not a detail pass: fewer, darker, bigger shapes beat more parts.

## Why
`src/scene/cockpit.js` is lit too evenly (the red flood plus bright emissive panel textures), so the flat
box shapes show their flatness; the windscreen view is weak because the inside is as bright as the outside.
Nothing is built behind the eye (the cockpit's aft end is open), so turning the head shows the night world.

## Your task
1. **Darken to silhouettes.** Cut the red flood (`PointLight` near the end of `create`) to a faint fill, drop the
   emissive strength of the panel/overhead/glareshield textures by about half, and make the shell, seats and
   pilots near-black (they should read only by their outline against the windows and by a thin moonlit edge).
   Keep the displays as small dim glows (PFD/ND green-blue, amber caution lights): a few points of colour in the dark.
2. **Moonlight through the windscreen.** Give the shapes facing the windows (glareshield top, window posts,
   pilots' shoulders and headsets) a faint cool moonlit rim, e.g. a slightly lighter, bluer material on their
   top/front faces or a cheap fake rim term. No new live lights (the cockpit already uses the scene's third).
3. **The cabin behind the seats.** Close the aft end of the cockpit about 1.2–1.8 m behind the eye: a dark aft
   bulkhead with the cockpit doorway (dark opening, a curtain), a crew bunk or a navigator's station on one side,
   a circuit-breaker panel on the other with a handful of tiny dim lamps, and ceiling/floor joining it to the
   existing shell. Dark grey, red-tinted from the fill, mostly silhouettes. Check it from both shoulder shots below.

## Allowed files
- `src/scene/cockpit.js`
- `src/scene/cockpit-aft.js` (new, only if `cockpit.js` would pass 15 KB; export a function `cockpit.js` calls)
- `review/NEON-004/*`

## Read first (don't change)
- `src/scene/util.js`: `bake()` (merge many boxes into one draw), `Box()`, `canvasTex()`, `viewGate()`.
- `src/main.js` `VIEWS.cockpit`: the jump-seat camera. The owner can drag to look around.
- `project files meshy-stills/interiors/cockpit-ref.jpg` is the approved look reference (the owner will send it
  if you can't see it); go darker than it.

## Budget (phone)
Current: about 44 draw calls in `?view=cockpit`. Allowed after your change: **+5 draw calls**, +8k triangles,
no new lights, no new textures over 1024². Each `.js` file under 15 KB.

## Look at it
Run `node tools/serve.mjs`, browser at 844×390. Save these screenshots to `review/NEON-004/`:
1. `front.jpg`: `http://localhost:8000/?view=cockpit` (silhouettes against a bright moonlit windscreen)
2. `left.jpg`: `http://localhost:8000/?view=cockpit&cam=0.1,-1.0,-29.5,2.3,-0.1` (over the left shoulder: cabin, not sky)
3. `right.jpg`: `http://localhost:8000/?view=cockpit&cam=0.1,-1.0,-29.5,-2.3,-0.1` (over the right shoulder)
4. `back.jpg`: `http://localhost:8000/?view=cockpit&cam=0.1,-1.0,-29.5,3.14,-0.1` (straight back: the aft bulkhead)

## Done when
- `front.jpg`: the inside is clearly darker than the outside; pilots and frames read as silhouettes; displays are small glows.
- `left/right/back.jpg`: closed, dark cabin, no night sky or mountains visible behind the seats.
- Draw calls ≤ 49 on the readout in all four shots; no new lights.
- `node tools/check.mjs NEON-004` prints PASS, `review/NEON-004/SELF-CHECK.md` + the four shots saved, branch
  pushed, one line "Pushed neon/004-cockpit-dark" (see AGENTS.md).
