// Tanker stand-in geometry (NEON-001): a KC-135-sized airframe built from lofted rings, no downloads.
// Frame: nose towards -Z (tip at z = -36), tail cone ends at z = +5.4, up is +Y, right wing is +X.
// The boom pod camera (0,-1.2,0) sits inside the tail cone, so the hull is back-facing (culled) from there.
// Exports frameAt(z) (fuselage cross-section) and build() -> { paint, dark } (merged BufferGeometries).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const T = 5;            // metres covered by one texture tile
const SEG = 104;        // fuselage segments around

// Fuselage keys: z, top line, bottom line, half width (metres).
const KEYS = [
  [-36.0, -0.35, -0.35, 0.0], [-35.85, 0.05, -0.72, 0.48], [-35.3, 0.6, -1.12, 0.95], [-34.3, 1.12, -1.48, 1.4],
  [-33.0, 1.55, -1.72, 1.72], [-31.4, 1.86, -1.86, 1.86], [-29.5, 1.95, -1.9, 1.9], [-6.0, 1.95, -1.9, 1.9],
  [-2.5, 1.94, -1.84, 1.86], [0.0, 1.88, -1.72, 1.74], [2.0, 1.78, -1.52, 1.5], [3.6, 1.66, -1.28, 1.18],
  [4.6, 1.5, -0.55, 0.78], [5.15, 1.32, 0.25, 0.36], [5.4, 0.95, 0.75, 0.0],
];

function interp(z, c) {
  const k = KEYS;
  if (z <= k[0][0]) return k[0][c];
  if (z >= k[k.length - 1][0]) return k[k.length - 1][c];
  let i = 0;
  while (k[i + 1][0] < z) i++;
  const z0 = k[i][0], z1 = k[i + 1][0], h = z1 - z0, s = (z - z0) / h;
  const slope = (j) => {
    if (j === 0 || j === k.length - 1) return (k[Math.min(j + 1, k.length - 1)][c] - k[Math.max(j - 1, 0)][c]) /
      (k[Math.min(j + 1, k.length - 1)][0] - k[Math.max(j - 1, 0)][0]);
    const a = (k[j][c] - k[j - 1][c]) / (k[j][0] - k[j - 1][0]), b = (k[j + 1][c] - k[j][c]) / (k[j + 1][0] - k[j][0]);
    return a * b <= 0 ? 0 : (a + b) / 2;   // flat at turning points: no overshoot
  };
  const m0 = slope(i) * h, m1 = slope(i + 1) * h, s2 = s * s, s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * k[i][c] + (s3 - 2 * s2 + s) * m0 + (-2 * s3 + 3 * s2) * k[i + 1][c] + (s3 - s2) * m1;
}

export function frameAt(z) {
  const top = interp(z, 1), bot = interp(z, 2), w = Math.max(0, interp(z, 3));
  return { cy: (top + bot) / 2, ry: Math.max(0, (top - bot) / 2), rx: w };
}
// Point on the hull: angle a from the top (+ towards +X), pushed out by `out` metres.
export function hull(z, a, out = 0) {
  const f = frameAt(z);
  return [Math.sin(a) * (f.rx + out), f.cy + Math.cos(a) * (f.ry + out), z];
}

// Rings (arrays of [x,y,z], equal length, closed loops) -> indexed BufferGeometry. uv(i, j, p) -> [u, v].
function skin(rings, uv, flip = false) {
  const n = rings[0].length, pos = [], uvs = [], idx = [];
  rings.forEach((r, i) => {
    for (let j = 0; j <= n; j++) {
      const p = r[j % n]; pos.push(p[0], p[1], p[2]);
      const t = uv(i, j, p); uvs.push(t[0], t[1]);
    }
  });
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) {
    const a = i * (n + 1) + j, b = a + n + 1, c = b + 1, d = a + 1;
    if (flip) idx.push(a, d, b, b, d, c); else idx.push(a, b, d, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function fuselage() {
  const zs = [];
  for (let z = -36; z < -29.5; z += 0.13) zs.push(z);
  for (let z = -29.5; z < -4; z += 0.32) zs.push(z);
  for (let z = -4; z < 5.4; z += 0.12) zs.push(z);
  zs.push(5.4);
  const rings = zs.map((z) => Array.from({ length: SEG }, (_, j) => hull(z, (j / SEG) * Math.PI * 2)));
  return skin(rings, (i, j) => [(j / SEG) * 3, zs[i] / T]);
}

// A patch of hull (windows, panels) just proud of the skin.
function patch(z0, z1, a0, a1, nz = 10, na = 10, out = 0.015) {
  const rings = [];
  for (let i = 0; i <= nz; i++) {
    const z = z0 + (z1 - z0) * (i / nz), r = [];
    for (let j = 0; j <= na; j++) r.push(hull(z, a0 + (a1 - a0) * (j / na), out));
    rings.push(r);
  }
  // open strip: build directly (skin closes loops)
  const pos = [], uvs = [], idx = [], w = na + 1;
  rings.forEach((r, i) => r.forEach((p, j) => { pos.push(...p); uvs.push(j / na, i / nz); }));
  for (let i = 0; i < nz; i++) for (let j = 0; j < na; j++) {
    const a = i * w + j, b = a + w;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Closed airfoil loop, 2M points: [chord fraction, thickness offset per unit thickness*chord].
function airfoil(M) {
  const yt = (s) => 5 * (0.2969 * Math.sqrt(s) - 0.126 * s - 0.3516 * s * s + 0.2843 * s ** 3 - 0.1036 * s ** 4);
  const pts = [];
  for (let k = 0; k < M; k++) { const s = (1 + Math.cos(Math.PI * k / M)) / 2; pts.push([s, yt(s)]); }
  for (let k = 0; k < M; k++) { const s = (1 - Math.cos(Math.PI * k / M)) / 2; pts.push([s, -yt(s)]); }
  return pts;
}

// Lofted surface: stations [{ le:[x,y,z], c, t }], chord along +Z, thickness along `thick` axis ('y' or 'x').
function loft(stations, M, thick, flip, uvAxis) {
  const af = airfoil(M);
  const rings = stations.map(({ le, c, t }) => af.map(([s, h]) => {
    const o = h * t * c;
    return thick === 'y' ? [le[0], le[1] + o, le[2] + s * c] : [le[0] + o, le[1], le[2] + s * c];
  }));
  return skin(rings, (i, j, p) => [p[uvAxis] / T, p[2] / T], flip);
}

const TAN35 = Math.tan(35 * Math.PI / 180), DIH = Math.tan(7 * Math.PI / 180);
export const wingLE = (x) => -22 + (x - 1.2) * TAN35;
export const wingY = (x) => -1.2 + (x - 1.2) * DIH;
const wingC = (x) => (x < 6 ? 9 - (x - 1.2) * 2.7 / 4.8 : 6.3 - (x - 6) * 3.9 / 14);
export const TIP = 20.05;

function wing(side) {
  const st = [], N = 48;
  for (let i = 0; i <= N; i++) {
    const x = 1.2 + (TIP - 1.25) * (i / N) ** 0.9;
    st.push({ le: [x * side, wingY(x), wingLE(x)], c: wingC(x), t: 0.13 - 0.045 * (i / N) });
  }
  const xe = TIP;   // close the tip
  st.push({ le: [xe * side, wingY(xe), wingLE(xe) + 0.6], c: wingC(xe) - 0.8, t: 0.002 });
  return loft(st, 32, 'y', side < 0, 0);
}

function stab(side) {
  const st = [], N = 24;
  for (let i = 0; i <= N; i++) {
    const x = 0.6 + 6.1 * (i / N);
    st.push({ le: [x * side, 0.55 + (x - 0.6) * DIH, -0.6 + (x - 0.6) * TAN35 * 1.05], c: 4.3 - 2.7 * (i / N), t: 0.1 });
  }
  st.push({ le: [6.75 * side, 0.55 + 6.15 * DIH, -0.6 + 6.15 * TAN35 * 1.05 + 0.4], c: 1.0, t: 0.002 });
  return loft(st, 24, 'y', side < 0, 0);
}

function fin() {
  const st = [], N = 30;
  for (let i = 0; i <= N; i++) {
    const f = i / N, y = 1.1 + 8.4 * f;
    st.push({ le: [0, y, -5.2 + 8.4 * f], c: 8.2 - 5.8 * f, t: 0.1 });
  }
  st.push({ le: [0, 9.55, 3.6], c: 2.0, t: 0.002 });
  return loft(st, 24, 'x', true, 1);
}

// Podded CFM56-style engine: a lathe along +Z from z0, centre (x, y). Returns { shell, dark }.
function nacelle(x, y, z0) {
  const prof = [[0, 0.8], [0.15, 0.88], [0.6, 0.94], [1.6, 0.96], [2.8, 0.88], [3.8, 0.7], [4.4, 0.6], [4.8, 0.55]];
  const S = 40, rings = [], zs = [];
  for (let i = 0; i <= S; i++) {
    const zl = 4.8 * (i / S);
    let k = 0; while (k < prof.length - 2 && prof[k + 1][0] < zl) k++;
    const s = (zl - prof[k][0]) / (prof[k + 1][0] - prof[k][0]), e = s * s * (3 - 2 * s);
    const r = prof[k][1] + (prof[k + 1][1] - prof[k][1]) * e;
    zs.push(z0 + zl);
    rings.push(Array.from({ length: 48 }, (_, j) => { const a = (j / 48) * Math.PI * 2;
      return [x + Math.sin(a) * r, y + Math.cos(a) * r, z0 + zl]; }));
  }
  const shell = skin(rings, (i, j) => [(j / 48) * 1.2, zs[i] / T]);
  const fan = new THREE.CircleGeometry(0.78, 40).rotateY(Math.PI).translate(x, y, z0 + 0.25);
  const cone = new THREE.ConeGeometry(0.32, 0.9, 24).rotateX(Math.PI / 2).translate(x, y, z0 + 5.05);
  const pipe = new THREE.CylinderGeometry(0.54, 0.54, 0.3, 40, 1, true).rotateX(Math.PI / 2).translate(x, y, z0 + 4.66);
  return { shell, dark: [fan, cone, pipe] };
}

function pylon(x, yTop, yBot, le) {
  const st = [];
  for (let i = 0; i <= 8; i++) {
    const f = i / 8;
    st.push({ le: [x, yBot + (yTop - yBot) * f, le - 1.4 + 1.0 * f], c: 4.2 - 0.6 * f, t: 0.09 });
  }
  return loft(st, 16, 'x', true, 1);
}

export const ENGINES = [7.0, 13.2];

export function build() {
  const paint = [fuselage(), wing(1), wing(-1), stab(1), stab(-1), fin()];
  const dark = [];
  for (const ax of ENGINES) for (const s of [1, -1]) {
    const x = ax * s, wy = wingY(ax), le = wingLE(ax), cy = wy - 1.55;
    const n = nacelle(x, cy, le - 3.2);
    paint.push(n.shell, pylon(x, wy + 0.1, cy + 0.6, le));
    dark.push(...n.dark);
  }
  // No boom hinge fairing: any box there sits right across the boom pod's view (Claude, 15 Dec).
  // Cockpit glazing: windscreen band and side windows; a few cabin windows and the belly pod window frame.
  dark.push(patch(-34.6, -33.85, -0.85, 0.85, 6, 24));
  for (const s of [1, -1]) {
    dark.push(patch(-33.85, -32.6, s * 0.95, s * 1.3, 6, 6));
    for (let z = -28; z < -10; z += 3.1) dark.push(patch(z, z + 0.35, s * 1.15, s * 1.25, 2, 2));
  }
  const merge = (list) => mergeGeometries(list, false);
  return { paint: merge(paint), dark: merge(dark) };
}
