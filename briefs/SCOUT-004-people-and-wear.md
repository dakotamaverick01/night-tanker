# SCOUT-004: People, wear and finishing detail

**Branch:** `scout/004-people-and-wear`, made from `origin/claude/project-thread-tajt15` (this brief lives there).
Follow `AGENTS.md` (Scout section, privacy rules). Research only: no code, no downloads into the repo.

## Goal
Find free 3D models that will make our KC-135 interiors look rich, worn and full. **Look beats accuracy.**
A prop does NOT have to be a real KC-135 part, or even from a plane. A Soviet fuse box, a submarine valve
wheel, a tank radio, a sci-fi console: if it would *look* right in a dark, red-lit 1960s military jet, list it.
Foreign writing on it is fine (we blur or dim it). Be bold and creative: say how we could reuse each one.

## What to find
- **People seen from behind or in shadow:** free rigged or posed pilots, aircrew, soldiers in flight
  suits and helmets, someone asleep on cargo. Faces are never shown close, so low detail is fine.
  Free animations for them (sitting, breathing, turning the head, reaching for a switch).
- **Finishing detail:** placards, warning stickers, stencils, grime and scratch decals, quilted padding,
  cable bundles, rivet and panel-line textures, worn paint and metal materials (also textures, not only
  models: ambientCG, Poly Haven textures count here).
- **Out-of-the-box picks:** anything you think would make a dark interior look like a big-budget game.

## Where to look (and any others you know)
Sketchfab (filter: downloadable + CC licences), Poly Haven models, Smithsonian Open Access 3D, NASA 3D
Resources, BlenderKit (free tier), OpenGameArt, Kenney, Quaternius, itch.io (CC0 asset packs), Printables
and Thingiverse (only if the model is detailed enough to look good), GitHub repos of CC0 game assets.
Search ideas: "pilot", "aircrew", "flight suit", "soldier sitting", "sleeping", "Mixamo" (free with an Adobe account), "decals", "warning labels", "grunge", "quilted", "cable".

## Licences
Only: public domain, CC0, CC-BY, CC-BY-SA. Skip NC, ND, "editorial", "personal use only", unclear or
missing licences, and anything ripped from films or games. Copy the licence exactly as the page states it.

## Your task
1. Open each page yourself. Never invent a link.
2. List **20 to 30 models**, best first, in `reference/scout-004-people-and-wear.md` as one table:
   name | what it could be in our game | page link | licence (exact) | author (for the credit) |
   triangle or polygon count and file format if shown | preview image link | verdict GREAT / OK / WEAK.
3. Favour: chunky detail that reads in the dark, worn metal, dials, cables, switches, real-looking wear.
   Under ~50k triangles each is ideal; a heavier one is fine if it's GREAT (we can simplify it).
4. Under the table, 3 to 5 lines: the **boldest reuse ideas** you saw (e.g. "this tank panel as the
   boom operator's side console").

## Allowed files
- `reference/scout-004-people-and-wear.md`
- `briefs/*` (the other Scout briefs ride along on this branch)

## Done when
- The table has at least 20 real, opened links with exact licences.
- `node tools/check.mjs SCOUT-004` prints PASS, branch pushed, and you end with **one line**:
  "Pushed scout/004-people-and-wear". No walkthrough.
