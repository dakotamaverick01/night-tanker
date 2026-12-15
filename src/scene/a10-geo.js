// A-10 stand-in geometry (NEON-001): built in code, merged by material so the whole airframe is one draw.
// Nose towards -Z, pilot's left = -X. 16 m long (nose z=-8 to tailplane z=+8), 17.5 m straight wing.
// Damage: ragged hole with torn, curled skin in the LEFT wing (HOLE), left engine scorched dark (vertex colours).
// About 50k triangles. Every part gets position, normal, colour (soot / bare metal, multiplies the 2K maps) and a
// per-face box-projected UV (1 texture unit = 18 m) so one 2K camouflage set covers the whole jet.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const SPAN = 8.75, WY = -0.42;
export const wingLE = (x) => -0.35 + 0.15 * Math.abs(x) / SPAN;
export const wingChord = (x) => 3.2 - 1.1 * Math.abs(x) / SPAN;
const HX = -5.2, HF = 0.42;
export const HOLE = new THREE.Vector3(HX, WY, wingLE(HX) + HF * wingChord(HX));
const NAC = { x: 1.55, y: 1.35, z0: 2.2, z1: 5.8 };

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const sgnPow = (c, e) => Math.sign(c) * Math.abs(c) ** e;

// Fuselage half-width / half-height at z.
export function fus(z) {
  let r;
  if (z < -5) r = 0.98 * Math.sqrt(Math.max(0, 1 - ((-5 - z) / 3) ** 2));
  else if (z < 1.5) r = 0.98 + 0.06 * (z + 5) / 6.5;
  else if (z < 6.6) r = 1.04 - 0.62 * sm(1.5, 6.6, z);
  else r = 0.42 * Math.sqrt(Math.max(0, 1 - ((z - 6.6) / 0.5) ** 2));
  return [r * 0.82, r * 1.05];
}

function grid(nu, nv, fn) {
  const p = new Float32Array((nu + 1) * (nv + 1) * 3), idx = [];
  let k = 0;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const q = fn(i / nu, j / nv); p[k++] = q[0]; p[k++] = q[1]; p[k++] = q[2];
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 2, d = a + nu + 1;
    idx.push(a, b, d, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(idx);
  return g;
}

// A body of revolution (superellipse section, e < 1 = boxier) along Z.
function body(nu, nv, z0, z1, prof, cx, cy, e, dense) {
  return grid(nu, nv, (u, v) => {
    const z = z0 + (z1 - z0) * (dense ? 1 - Math.cos(v * Math.PI / 2) : v);
    const [rx, ry] = prof(z), a = u * Math.PI * 2;
    return [cx + rx * sgnPow(Math.cos(a), e), cy + ry * sgnPow(Math.sin(a), e), z];
  });
}

const thick = (f) => Math.sqrt(f) * (1 - f) / 0.385;   // 0 at both edges, 1 at 1/3 chord
const cosF = (v) => (1 - Math.cos(Math.PI * v)) / 2;

// Ragged hole outline and the sectors where torn skin stays attached and curls.
const rag = (t) => 0.55 + 0.12 * Math.sin(3 * t + 1) + 0.08 * Math.sin(7 * t + 2) + 0.05 * Math.sin(13 * t + 0.5);
const petal = (t) => Math.sin(5 * t + 0.7) > 0.45;

function wingSurface(side) {
  const g = grid(140, 32, (u, v) => {
    const x = -SPAN + 2 * SPAN * u, a = Math.abs(x) / SPAN, c = wingChord(x), f = cosF(v);
    let ht = c * 0.16 * (1 - 0.25 * a) / 2 * thick(f);
    ht *= Math.sqrt(Math.min(1, (SPAN - Math.abs(x)) / 0.15));
    const droop = a > 0.9 ? -(a - 0.9) * 1.4 : 0;
    return [x, WY + side * ht + droop, wingLE(x) + f * c];
  });
  const p = g.attributes.position, orig = p.array.slice(), sc = side > 0 ? 1 : 1.2;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = orig[i * 3], z = orig[i * 3 + 2], dx = x - HOLE.x, dz = z - HOLE.z;
    const d = Math.hypot(dx, dz), t = Math.atan2(dz, dx), R = rag(t) * sc;
    let c = 1;
    if (d < R && d > 0.2 && petal(t)) {   // torn flap: hinge at the hole edge, bent up (top) or down (bottom)
      const s = R - d, phi = 1.1 + 0.4 * Math.sin(11 * t);
      const nd = R - s * Math.cos(phi);
      p.setXYZ(i, HOLE.x + Math.cos(t) * nd, p.getY(i) + side * s * Math.sin(phi), HOLE.z + Math.sin(t) * nd);
      c = s > 0.12 ? 1.7 : 0.25;   // bare metal at the torn tip, scorched at the bend
    } else if (d >= R) {
      if (d < R + 0.4) p.setY(i, p.getY(i) + side * 0.05 * (1 - (d - R) / 0.4) * (0.5 + 0.5 * Math.sin(17 * t)));
      c = 0.1 + 0.9 * sm(R, R + 0.9 + 0.3 * Math.sin(7 * t), d);
      if (dz > 0) c *= 1 - 0.7 * Math.exp(-((dx / (0.35 + dz * 0.12)) ** 2)) * Math.exp(-dz / 5);   // soot streak aft
    }
    col[i * 3] = c; col[i * 3 + 1] = c * 0.97; col[i * 3 + 2] = c * 0.93;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  // Remove the skin inside the hole (judged on the undeformed shape).
  const idx = g.index.array, keep = [];
  for (let i = 0; i < idx.length; i += 3) {
    let cx = 0, cz = 0;
    for (let k = 0; k < 3; k++) { cx += orig[idx[i + k] * 3] / 3; cz += orig[idx[i + k] * 3 + 2] / 3; }
    const dx = cx - HOLE.x, dz = cz - HOLE.z, t = Math.atan2(dz, dx), d = Math.hypot(dx, dz);
    if (d >= (petal(t) ? 0.2 : rag(t) * sc)) keep.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  g.setIndex(keep);
  g.computeVertexNormals();
  return g;
}

function surfacePair(nu, nv, fn) {   // thin lifting surface: fn(u, f, side) -> [x, y, z]
  return [1, -1].map((s) => { const g = grid(nu, nv, (u, v) => fn(u, cosF(v), s)); g.computeVertexNormals(); return g; });
}

// Colour by a function of position (for parts without their own colours).
function paint(g, fn) {
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const c = fn(p.getX(i), p.getY(i), p.getZ(i));
    col[i * 3] = c; col[i * 3 + 1] = c * 0.97; col[i * 3 + 2] = c * 0.93;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// Left engine and the fuselage around it: burnt dark, streaked aft.
function soot(x, y, z) {
  const dx = x + NAC.x, dy = y - NAC.y, r = Math.hypot(dx, dy);
  if (r < 0.9 && z > NAC.z0 - 0.1) return 0.14 + 0.1 * Math.sin(z * 9 + Math.atan2(dy, dx) * 5) ** 2;
  const near = Math.exp(-((r - 0.7) ** 2) / 0.25) * sm(NAC.z0, NAC.z1 + 1.5, z);
  return 1 - 0.6 * near;
}

function finish(g) {
  if (!g.attributes.normal) g.computeVertexNormals();
  g = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  const p = g.attributes.position.array, uv = new Float32Array(p.length / 3 * 2);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.length; i += 9) {
    a.fromArray(p, i); b.fromArray(p, i + 3); c.fromArray(p, i + 6);
    b.sub(a); c.sub(a); b.cross(c);
    const nx = Math.abs(b.x), ny = Math.abs(b.y), nz = Math.abs(b.z);
    for (let k = 0; k < 3; k++) {
      const x = p[i + k * 3], y = p[i + k * 3 + 1], z = p[i + k * 3 + 2], o = (i / 3 + k) * 2;
      const [s, t] = ny >= nx && ny >= nz ? [x, z] : nx >= nz ? [z, y] : [x, y];
      uv[o] = (s + 9) / 18; uv[o + 1] = (t + 9) / 18;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

function box(w, h, d, x, y, z, rz = 0, seg = 1) {
  const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg * 2);
  g.rotateZ(rz); g.translate(x, y, z);
  return g;
}

function disc(r, x, y, z) {
  const g = new THREE.CircleGeometry(r, 32);
  g.translate(x, y, z);
  return g;
}

export function buildA10() {
  const parts = [];
  // Fuselage: boxy section, blunt nose, tapering to the tail cone.
  parts.push(paint(body(64, 110, -8, 7.1, fus, 0, 0, 0.7, true), soot));
  // Nose gun (GAU-8 barrel cluster), offset left as on the real jet.
  parts.push(paint(new THREE.CylinderGeometry(0.11, 0.11, 1.1, 16).rotateX(Math.PI / 2).translate(-0.12, -0.3, -8.1), () => 0.35));
  // Wing with the damaged left side.
  parts.push(wingSurface(1), wingSurface(-1));
  // Main gear pods under the wing.
  for (const s of [-1, 1]) {
    const pod = (z) => { const r = 0.38 * Math.sqrt(Math.max(0, 1 - ((z - 0.05) / 1.55) ** 2)); return [r, r * 0.9]; };
    parts.push(paint(body(32, 24, -1.5, 1.6, pod, s * 3.0, WY - 0.25, 1), () => 1));
  }
  // Engines high on the rear fuselage; pylons to the fuselage.
  for (const s of [-1, 1]) {
    const L = NAC.z1 - NAC.z0;
    const nac = (z) => { const t = (z - NAC.z0) / L, r = 0.6 + 0.1 * Math.sin(Math.PI * t) - 0.12 * t ** 3; return [r, r]; };
    parts.push(paint(body(48, 40, NAC.z0, NAC.z1, nac, s * NAC.x, NAC.y, 1), soot));
    parts.push(paint(disc(0.6, s * NAC.x, NAC.y, NAC.z0 + 0.15), () => 0.05));                // fan face
    parts.push(paint(disc(0.47, s * NAC.x, NAC.y, NAC.z1 - 0.15).rotateY(0), () => 0.04));     // exhaust
    parts.push(paint(box(0.95, 0.14, 2.2, s * 0.85, 0.98, NAC.z0 + 1.6, s * 0.56, 3), soot));
  }
  // Horizontal tail and the twin fins at its tips.
  parts.push(...surfacePair(60, 16, (u, f, s) => {
    const x = -3.05 + 6.1 * u, c = 1.7 - 0.25 * Math.abs(x) / 3;
    return [x, 0.25 + s * c * 0.05 * thick(f), 6.3 + 0.1 * Math.abs(x) / 3 + f * c];
  }).map((g) => paint(g, soot)));
  for (const fx of [-3.05, 3.05]) {
    parts.push(...surfacePair(24, 16, (u, f, s) => {
      const y = -0.75 + 2.95 * u, h = u, c = 1.95 - 0.55 * h - 0.5 * Math.max(0, h - 0.85) / 0.15;
      return [fx + s * c * 0.045 * thick(f), y, 5.95 + 0.25 * h + f * c];
    }).map((g) => paint(g, () => 1)));
  }
  const airframe = mergeGeometries(parts.map(finish));
  airframe.computeBoundingSphere();

  // Canopy bubble just aft of the receptacle.
  const cz = -4.4, top = fus(cz)[1];
  const canopy = new THREE.SphereGeometry(1, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.55, 0.6, 1.3).translate(0, top - 0.08, cz);

  // Emissive lights, one draw: HDR vertex colours (above 1) so the film look blooms them.
  const lights = [], G = [0.5, 2.2, 1.0];
  const lit = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); lights.push(g.index ? g.toNonIndexed() : g); };
  const fz = -3.0, fw = fus(fz)[0];
  lit(box(0.05, 0.06, 1.1, fw + 0.01, 0.15, fz), G); lit(box(0.05, 0.06, 1.1, -fw - 0.01, 0.15, fz), G);   // nose strips
  for (const s of [-1, 1]) {
    const tx = s * (SPAN - 0.9);
    lit(box(0.06, 0.04, 1.2, tx, WY + 0.08, wingLE(tx) + 1.0), G);                            // wing strips
    lit(box(0.04, 1.1, 0.06, s * 3.12, 0.85, 7.0), G);                                         // fin strips
  }
  const tip = (x, c) => lit(new THREE.SphereGeometry(0.11, 8, 6).translate(x, WY - 0.12, wingLE(x) + 0.5), c);
  tip(-SPAN + 0.05, [4, 0.3, 0.2]); tip(SPAN - 0.05, [0.3, 4, 0.6]);                            // nav: red left, green right
  lit(new THREE.SphereGeometry(0.09, 8, 6).translate(0, 0.05, 7.12), [3, 3, 2.8]);                // tail white
  lit(disc(0.4, NAC.x, NAC.y, NAC.z1 - 0.12).deleteAttribute('uv').deleteAttribute('normal'), [0.9, 0.32, 0.1]);   // live engine heat

  const recZ = -5.9;
  return {
    airframe, canopy,
    lights: mergeGeometries(lights.map((g) => { for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'color') g.deleteAttribute(k); return g; })),
    receptacle: new THREE.Vector3(0, fus(recZ)[1] - 0.02, recZ),
    noseSlope: Math.atan2(fus(recZ + 0.2)[1] - fus(recZ - 0.2)[1], 0.4),
    leak: new THREE.Vector3(HOLE.x, WY - 0.12, HOLE.z + 0.45),
  };
}
