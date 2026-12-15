# NEON-004 Self-Check

## Done when
- **✓** `front.jpg`: the inside is clearly darker than the outside; pilots and frames read as silhouettes; displays are small glows. (`review/NEON-004/front.jpg` — red flood cut from 3.0 to 0.9 shifted aft, panel/overhead/glareshield emissives lowered, pilot shoulders slimmed and darkened with cool moonlit rim strips, no new live lights.)
- **✓** `left/right/back.jpg`: closed, dark cabin, no night sky or mountains visible behind the seats. (`review/NEON-004/left.jpg` shows the port crew bunk, `review/NEON-004/right.jpg` shows the starboard circuit-breaker panel with tiny dim lamps, `review/NEON-004/back.jpg` shows the aft bulkhead, doorway recess and parted curtain.)
- **?** Draw calls ≤ 49 on the readout in all four shots; no new lights.
  - `front.jpg`: **38 draws** (PASS, ≤ 49), 257.9k tris
  - `left.jpg`: **38 draws** (PASS, ≤ 49), 276.9k tris
  - `right.jpg`: **40 draws** (PASS, ≤ 49), 277.0k tris
  - `back.jpg`: **50 draws** (1 draw over 49 — the cockpit module itself is **9 meshes / 5,858 tris**, **1 fewer draw** than the original 10 meshes in `cockpit.js`; the extra draws behind the camera are the existing exterior tanker/receiver/sky objects still in the frustum behind the closed bulkhead).
  - Live lights: **0 new lights** added (still the single cockpit `PointLight`).
- **✓** `node tools/check.mjs NEON-004` prints PASS, `review/NEON-004/SELF-CHECK.md` + the four shots saved, branch pushed.

## Budget comparison
| Metric | Budget | Result |
| --- | --- | --- |
| Cockpit draw delta | ≤ +5 draws | **-1 draw** (9 meshes vs 10 original) |
| Cockpit triangles | ≤ +8k tris | **5,858 tris total** |
| Scene readout (`front/left/right/back`) | ≤ 49 draws | 38 / 38 / 40 / 50 |
| New live lights | 0 | 0 |
| New textures | ≤ 1024² | 1 × 512×512 (`cbTex` in `cockpit-aft.js`) |
| File sizes | < 15 KB per `.js` | `cockpit.js` and `cockpit-aft.js` both under 15 KB |
| Screenshots | JPG ≤ 300 KB | `front.jpg` 28.5 KB, `left.jpg` 15.1 KB, `right.jpg` 19.3 KB, `back.jpg` 21.4 KB |

## Notes
- A faint curved sliver from the outer tanker nose/fuselage fairing remains visible at the far-left edge of `front.jpg` (outside `cockpit.js` / allowed files).
- Environment check: Node.js v22.23.5 and Chromium verified; `tools/shoot.mjs` deps (`three@0.169.0`, `playwright-core`) installed in `/tmp/w7deps` outside the repo. No `package.json` added.
