// Markings, stencils and formation lights for the three jets, as 2009 USAF jets wore them (low-visibility greys).
// Units and serials are made up: tail codes TK (Tusk 45's A-10s) and BR (Brass flight's F-15Es); the tanker wears
// an AMC-style tail band for a made-up base. Serials use fiscal years in which no jet of that type was built.
// Coordinates are the jet's own metres as tools/jets.mjs baked them: nose -Z, left wing -X, up +Y.
// Each marking: art (jet-paint.js), at [x, y, z], dir (which way the painted face looks: '+x', '-x', '+y', '-y'),
// w, h (metres), optional rot (degrees), depth (how far through the skin it reaches), glow (1 = lit: emissive).
// MARKS[jet] = { look, weather, marks, holes? }. look: paint roughness/metalness; weather: grime strengths.

const A10_GREY = '#2c3034', F15_INK = '#15171a', TANK_INK = '#1d2024', RED = '#8f2a24', STENCIL = '#2b2f33';
const SLIME = '#9dff5a';

// Left and right copies: `side(-1, {...})` puts a marking on the left (-X) face, mirrored position.
const both = (m) => [{ ...m, at: [-Math.abs(m.at[0]), m.at[1], m.at[2]], dir: '-x' }, { ...m, at: [Math.abs(m.at[0]), m.at[1], m.at[2]], dir: '+x' }];

export const TAIL = { a10: 'TK', f15e: 'BR' };

export const MARKS = {
  a10: {
    look: { roughness: 0.55, metalness: 0.08, albedo: 0.7 },
    weather: { panel: 0.22, grime: 0.35, streak: 0.4, edge: 0.2 },
    // Close-up detail (jet-skin.js): [soot, heat tint, oil, seam grime]; soot sources [x, y, z, radius, plume length]
    // on the right side (mirrored): the engine exhausts, and the gun gas that blackens an A-10's lower nose.
    detail: [1.4, 0.5, 0.55, 0.35],
    soot: [[1.47, 0.82, 5.25, 0.55, 5.5], [1.5, -0.2, 5.5, 0.6, 3.5], [0, -0.95, -8.15, 0.3, 4.0]],
    marks: () => [
      // Touch-up paint over the made-up roundels and lettering Meshy painted on (drawn first, under the rest).
      ...[[-2.2, -0.4], [2.2, -0.4], [0, 0], [0, -1.6], [5.3, 0.2], [-6.6, -0.1]].map(([x, z]) =>
        ({ art: 'patch', color: '#76808a', at: [x, 0, z], dir: '+y', w: x === 0 ? 0.5 : 1.4, h: x === 0 ? 0.5 : 1.0, depth: 2 })),
      // Tails (outer faces): code, small "AF 84" over the serial, a squadron stripe across the top.
      ...both({ art: 'text', text: TAIL.a10, color: A10_GREY, at: [3.0, 0.75, 6.75], w: 1.3, h: 0.95, squeeze: 0.95 }),
      ...both({ art: 'text', text: 'AF 84\n0391', color: A10_GREY, at: [3.0, -0.25, 6.85], w: 0.8, h: 0.5 }),
      ...both({ art: 'checks', color: '#1d2a44', color2: '#9a8f5a', at: [3.0, 1.62, 6.95], w: 1.5, h: 0.24 }),
      ...both({ art: 'slime', color: SLIME, glow: 1, at: [3.0, 0.25, 7.55], w: 1.1, h: 0.07, rot: 90 }),
      // Wings: star on top of the left wing (outboard of the damage), USAF on top of the right; the reverse below.
      { art: 'star', color: A10_GREY, at: [-7.6, -0.2, 0.75], dir: '+y', w: 2.3, h: 1.05, rot: 0 },
      { art: 'text', text: 'USAF', color: A10_GREY, at: [6.6, -0.25, 0.55], dir: '+y', w: 2.2, h: 0.75 },
      { art: 'star', color: A10_GREY, at: [6.6, -0.6, 0.55], dir: '-y', w: 2.1, h: 0.95 },
      { art: 'text', text: 'USAF', color: A10_GREY, at: [-6.6, -0.6, 0.55], dir: '-y', w: 2.2, h: 0.75 },
      // Nacelles: star-and-bar on the outer sides.
      ...both({ art: 'star', color: A10_GREY, at: [2.2, 0.9, 3.4], w: 1.3, h: 0.6 }),
      // Nose: lead-in lines to the refuelling receptacle, and the receptacle's own outline.
      { art: 'lines', color: '#d8d8cf', at: [0, 0.26, -7.45], dir: '+y', w: 0.42, h: 0.7, n: 2, t: 0.1 },
      // Canopy side: rescue arrow and ejection seat warning triangle; formation lights on the forward fuselage.
      ...both({ art: 'rescue', color: '#b8611f', at: [0.72, 0.35, -3.0], w: 0.7, h: 0.22 }),
      ...both({ art: 'tri', color: '#c22d24', color2: '#e0dcd0', at: [0.7, 0.55, -2.4], w: 0.2, h: 0.18 }),
      ...both({ art: 'slime', color: SLIME, glow: 1, at: [0.72, 0.05, -1.4], w: 0.9, h: 0.06 }),
      ...both({ art: 'slime', color: SLIME, glow: 1, at: [8.9, -0.25, 0.6], w: 1.2, h: 0.06, rot: 90 }),
      // Wing tops: walkway edges by the root, NO STEP over the flaps, small maintenance stencils.
      ...[-1, 1].flatMap((s) => [
        { art: 'walkway', color: STENCIL, at: [s * 1.6, -0.3, 0.6], dir: '+y', w: 1.6, h: 1.0, rot: 90 },
        { art: 'text', text: 'NO STEP', color: STENCIL, at: [s * 4.2, -0.42, 1.45], dir: '+y', w: 0.7, h: 0.14 },
        { art: 'text', text: 'NO STEP', color: STENCIL, at: [s * 6.0, -0.3, 1.45], dir: '+y', w: 0.7, h: 0.14 },
        { art: 'stencil', color: STENCIL, at: [s * 2.6, -0.4, -0.1], dir: '+y', w: 0.5, h: 0.16, seed: 4 + s },
        { art: 'text', text: 'FUEL 15 PSI MAX', color: STENCIL, at: [s * 3.4, -0.42, 0.25], dir: '+y', w: 0.6, h: 0.08 },
      ]),
      // Gun gas soot under the nose, exhaust soot behind the engines.
      { art: 'soot', color: 'rgba(8,8,8,0.75)', at: [0, -0.9, -7.6], dir: '-y', w: 0.9, h: 1.6 },
      ...both({ art: 'soot', color: 'rgba(10,9,8,0.3)', at: [1.6, 0.9, 5.9], w: 2.0, h: 0.8, depth: 0.3 }),
    ],
    // Battle damage on the left wing (receiver.js's leak point is at -5.3, -0.3, 0.1): flak and cannon holes.
    // [x, z, radius]: holes through both skins, torn bare-metal lips, scorch, fuel stain streaking aft.
    holes: [[-5.3, 0.1, 0.55], [-4.55, 0.7, 0.3], [-6.05, -0.45, 0.24], [-6.45, 0.85, 0.16], [-4.3, -0.3, 0.12], [-5.8, 1.3, 0.2], [-3.85, 1.0, 0.1], [-7.1, 0.2, 0.09], [-4.9, -0.75, 0.08]],
    wing: { x: [-8.9, -3.2], y: [-0.9, -0.1] },
  },

  f15e: {
    look: { roughness: 0.5, metalness: 0.12, albedo: 0.72 },
    weather: { panel: 0.2, grime: 0.25, streak: 0.3, edge: 0.15 },
    detail: [0.85, 1.0, 0.45, 0.28],
    soot: [[0.65, -0.78, 8.3, 0.62, 3.5]],   // nozzles: heat-tinted metal ahead, soot on the stabs behind
    marks: () => [
      ...both({ art: 'text', text: TAIL.f15e, color: F15_INK, at: [1.94, 1.45, 7.75], w: 1.1, h: 0.85 }),
      ...both({ art: 'text', text: 'AF 95-312', color: F15_INK, at: [1.94, 0.75, 7.85], w: 1.1, h: 0.24 }),
      ...both({ art: 'checks', color: '#5c1d1d', color2: '#16181b', at: [1.92, 2.62, 8.55], w: 0.9, h: 0.22, rot: -32 }),
      ...both({ art: 'slime', color: SLIME, glow: 1, at: [1.94, 1.9, 8.35], w: 1.0, h: 0.06, rot: 58 }),
      // Intake sides: star-and-bar.
      ...both({ art: 'star', color: F15_INK, at: [1.9, -0.45, 0.2], w: 1.3, h: 0.6, fill: 0.25 }),
      { art: 'star', color: F15_INK, at: [-3.9, -0.4, 3.1], dir: '+y', w: 1.6, h: 0.72, fill: 0.25 },
      { art: 'text', text: 'USAF', color: F15_INK, at: [3.9, -0.4, 3.1], dir: '+y', w: 1.6, h: 0.5 },
      // Receptacle on the left wing root: the slipway's white lead-in lines and outline.
      { art: 'lines', color: '#cfd0ca', at: [-1.5, -0.08, -1.25], dir: '+y', w: 0.5, h: 1.1, n: 2, t: 0.09 },
      // Nose and canopy: rescue arrows, warning triangles, formation lights under the canopy and on the spine sides.
      ...both({ art: 'rescue', color: '#a8561c', at: [0.5, 0.35, -3.2], w: 0.6, h: 0.19 }),
      ...both({ art: 'tri', color: '#b52a22', color2: '#d8d4c8', at: [0.5, 0.5, -2.2], w: 0.18, h: 0.16 }),
      ...both({ art: 'slime', color: SLIME, glow: 1, at: [0.42, 0.02, -5.3], w: 1.0, h: 0.06 }),
      ...both({ art: 'slime', color: SLIME, glow: 1, at: [1.62, -0.3, -1.6], w: 0.9, h: 0.06 }),
      ...[-1, 1].flatMap((s) => [
        { art: 'walkway', color: '#2c3034', at: [s * 1.25, -0.05, 1.2], dir: '+y', w: 2.2, h: 0.8, rot: 90 },
        { art: 'text', text: 'NO STEP', color: '#2c3034', at: [s * 3.6, -0.4, 3.9], dir: '+y', w: 0.6, h: 0.12, rot: s * 28 },
        { art: 'stencil', color: '#2c3034', at: [s * 2.6, -0.35, 2.1], dir: '+y', w: 0.45, h: 0.15, seed: 9 + s },
      ]),
      { art: 'text', text: 'DANGER', color: '#9a2a22', at: [0, 0.6, -1.6], dir: '+y', w: 0.5, h: 0.1 },
      ...both({ art: 'soot', color: 'rgba(6,6,6,0.6)', at: [1.0, 0.0, -2.0], w: 0.6, h: 0.35 }),   // gun port
    ],
  },

  kc135: {
    look: { roughness: 0.48, metalness: 0.12, albedo: 0.8 },
    weather: { panel: 0.16, grime: 0.42, streak: 0.6, edge: 0.15 },
    detail: [0.9, 0.35, 0.6, 0.3],
    soot: [[7.2, -4.3, -16.0, 0.85, 9.0], [13.4, -3.9, -11.0, 0.8, 8.0]],   // CFM56 exhausts: soot under the flaps
    marks: () => [
      // Forward fuselage above the windows: U.S. AIR FORCE (reads front to back on both sides).
      ...both({ art: 'text', text: 'U.S. AIR FORCE', color: TANK_INK, at: [1.9, -1.1, -24.0], w: 9.0, h: 0.78, squeeze: 0.92 }),
      // Fin: band with the base name at the top, flag, serial.
      ...both({ art: 'band', text: 'CALDER', color: '#2b4a8a', at: [0.25, 5.15, 4.85], w: 2.6, h: 0.5, rot: -4 }),
      ...both({ art: 'flag', at: [0.27, 3.85, 3.85], w: 1.5, h: 0.8 }),
      ...both({ art: 'text', text: 'AF 66\n0187', color: TANK_INK, at: [0.3, 2.15, 3.6], w: 1.4, h: 0.85 }),
      // Belly: the white alignment stripe the receivers fly to, aft of the director lights to the boom.
      { art: 'lines', color: '#d9d9d2', at: [0, -3.8, -8.0], dir: '-y', w: 0.22, h: 20.0, n: 1, t: 1, depth: 2.2 },
      { art: 'text', text: 'USAF', color: TANK_INK, at: [9.0, -3.1, -13.6], dir: '-y', w: 3.0, h: 1.1, rot: 0 },
      { art: 'text', text: 'USAF', color: TANK_INK, at: [-9.0, -3.1, -13.6], dir: '+y', w: 3.0, h: 1.1 },
      { art: 'stencil', color: STENCIL, at: [0.8, -4.6, -18.5], dir: '-y', w: 0.6, h: 0.2, seed: 21 },
      { art: 'stencil', color: STENCIL, at: [-0.9, -4.4, -4.0], dir: '-y', w: 0.5, h: 0.2, seed: 22 },
      { art: 'text', text: 'NO STEP', color: STENCIL, at: [-0.6, -3.4, 1.2], dir: '-y', w: 0.6, h: 0.12 },
      // Grime the receivers stare at: fuel and hydraulic streaks aft of the wing root and around the boom.
      { art: 'soot', color: 'rgba(14,12,10,0.6)', at: [0, -4.5, -6.0], dir: '-y', w: 2.6, h: 9.0 },
      { art: 'soot', color: 'rgba(14,12,10,0.5)', at: [0, -3.2, 2.0], dir: '-y', w: 2.4, h: 4.0 },
    ],
  },
};
