// Painted moonlit mountains: the REAL Hindu Kush (owner 15 Dec), from public elevation data baked by tools/dem.py into
// assets/terrain/hindukush.bin: the mouth of the Panjshir, flying south-west home to Bagram (ahead, ~47 km), the high
// range aft under the boom pod. Peaks 2-3.5 km below the jets (flying at ALT), valleys 5-6 km.
// One height grid (256x256 segments = 131k triangles, 1 draw, 0 lights) with a 2048² colour texture baked offline
// by tools/sat_far.py (real Sentinel-2 snow, moonlight, cast shadows, gullies), the sharp close range on top
// (near-shade.jpg, tools/sat.py), its own haze, and village lights (1 draw).
// Trick: the grid is built at true size (out to ~66 km, spacing stretched away from the centre so the edge sits
// ~2° below the horizon) and drawn scaled down about the camera so it fits inside the far plane (4000). Scaling
// about the eye leaves the picture unchanged; the terrain is drawn first and then clears depth, so everything
// else (jets, clouds, the night-sky deck, haze) always draws over it, as it would at its true distance.
import * as THREE from 'three';
import { villages } from './villages.js';

const N = 256;                 // geometry segments per side
const HN = 512;                // height / shading grid (texture base) segments per side
const A = 6000, B = 60000;     // stretch: x = A*u + B*u|u|^5 (u in -1..1) -> ~47 m spacing near, 66 km edge
const ALT = 7600;              // the jets' altitude above sea level (about FL250)
const BASE = 1500 - ALT;       // valley floors, scene metres
const DEM = { n: 768, half: 66000 };   // tools/dem.py grid (~172 m spacing)
const NEAR = { n: 1000, half: 24000 };  // also near-shade.jpg: tools/sat.py, real Sentinel-2 winter snow, moonlit, 23 m/px
let nearTex = null, farTex = null;  // hindukush-near.bin: the close range at ~42 m, for crisp gullies under the pod
let dem = null, near = null, travel = 0;
const SPEED = 100, START = -8000, END = 18000;   // apparent ground speed m/s (real ~200: slowed so a long pod scene
// stays over the sharp satellite patch the pod looks down on); offset at each cut, easing to a stop near END   // Int16Array of metres above sea level, filled in create()
const S = 3700 / (Math.SQRT2 * (A + B) + 2000);   // drawn scale about the camera
const MOON = new THREE.Vector3(-0.3, 0.2, 0.93).normalize();   // same as night-sky.js

const stretch = (u) => A * u + B * u * Math.abs(u) ** 5;
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Value noise from a hashed lattice.
const P = new Uint8Array(512);
{
  let s = 20261215;
  const p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
}
// Gradient noise (-1..1): its zero lines form branching networks, so ridged sums make ranges, not craters.
const GX = new Float32Array(256), GY = new Float32Array(256);
for (let i = 0; i < 256; i++) { GX[i] = Math.cos(i * 2.39996); GY[i] = Math.sin(i * 2.39996); }
function gnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const X = xi & 255, Y = yi & 255;
  const g = (h, dx, dy) => GX[h] * dx + GY[h] * dy;
  const a = g(P[P[X] + Y], fx, fy), b = g(P[P[X + 1] + Y], fx - 1, fy);
  const c = g(P[P[X] + Y + 1], fx, fy - 1), d = g(P[P[X + 1] + Y + 1], fx - 1, fy - 1);
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  return ((a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v) * 1.4;
}

// Height (scene metres) at true world x, z: the real ground (bilinear), plus fine ridged detail below the data's
// ~170 m spacing. `foot` = sample spacing: detail finer than that fades out (no aliasing).
function sample(G, D, x, z) {
  const g = (D.n - 1) / (2 * D.half);
  const fx = Math.min(D.n - 1.001, Math.max(0, (x + D.half) * g)), fz = Math.min(D.n - 1.001, Math.max(0, (z + D.half) * g));
  const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * D.n + i;
  return (G[k] * (1 - u) + G[k + 1] * u) * (1 - v) + (G[k + D.n] * (1 - u) + G[k + D.n + 1] * u) * v;
}
function height(x, z, foot) {
  let h = sample(dem, DEM, x, z);
  const e = Math.max(Math.abs(x), Math.abs(z));
  if (near && e < NEAR.half) h += (sample(near, NEAR, x, z) - h) * sstep(NEAR.half, NEAR.half - 2500, e);
  let d = 0, amp = e < NEAR.half ? 60 : 70, f = 1 / 500;
  for (let o = 0; o < 5; o++) {
    const fade = sstep(2.5 * foot, 5 * foot, 1 / f);
    if (fade <= 0) break;
    const r = 1 - Math.abs(gnoise(x * f + o * 17.3, z * f - o * 9.1));
    d += (r * r - 0.45) * amp * fade; amp *= 0.5; f *= 2.1;
  }
  return h - ALT + d;
}

function bakeHeights() {
  const n = HN + 1, H = new Float32Array(n * n), X = new Float32Array(n);
  for (let i = 0; i < n; i++) X[i] = stretch(i / (HN / 2) - 1);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const fi = Math.max(X[Math.min(i + 1, HN)] - X[i], X[i] - X[Math.max(i - 1, 0)]);
      const fj = Math.max(X[Math.min(j + 1, HN)] - X[j], X[j] - X[Math.max(j - 1, 0)]);
      H[j * n + i] = height(X[i], X[j], Math.max(fi, fj));
    }
  }
  return { H, X };
}

const VS = /* glsl */ `
uniform float uS;
varying vec2 vU, vP;
varying float vD, vH;
varying vec3 vDir;
void main() {
  vU = uv;
  vP = position.xz;
  vH = position.y;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vec3 d = w.xyz - cameraPosition;
  vD = length(d) / uS;            // true distance
  vDir = d;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FS = /* glsl */ `
uniform sampler2D uMap, uNear;
uniform vec3 uMoon, uHaze, uGlow, uTint;
uniform float uExp, uDawn, uFlash;
varying vec2 vU, vP;
varying float vD, vH;
varying vec3 vDir;
void main() {
  vec2 q = vP / ${(2 * NEAR.half).toFixed(1)} + 0.5;   // the sharp satellite-snow patch under the jets
  float e = max(abs(q.x - 0.5), abs(q.y - 0.5));
  vec3 c = mix(texture2D(uMap, vU).rgb, texture2D(uNear, vec2(q.x, 1.0 - q.y)).rgb, 1.0 - smoothstep(0.43, 0.5, e));
  c = pow(c, vec3(1.55)) * uExp * uTint * 1.0;   // Stage A: deep night valleys, silver snow (target frame 2)
  float lum = dot(c, vec3(0.3, 0.5, 0.2));          // dawn (target frame 4): blue shadow, gold on the lit snow
  c = mix(c, mix(c * vec3(0.5, 0.52, 0.72), c * vec3(1.5, 1.12, 0.78), smoothstep(0.08, 0.6, lum)), uDawn);
  c = mix(c, vec3(dot(c, vec3(0.3, 0.5, 0.2))), 0.3 * uDawn);   // polish: dawn ground less saturated (was a blue sea)
  c += pow(c / max(uExp, 0.01), vec3(0.8)) * vec3(0.4, 0.5, 0.75) * uFlash * exp(-vD / 9000.0);   // storm: a strike lights the ridges just below
  vec3 v = normalize(vDir);
  float toMoon = max(0.0, dot(normalize(v.xz), normalize(uMoon.xz)));
  float low = 1.0 - smoothstep(0.0, 0.25, -v.y);    // near the horizon: a paler moonlit band
  vec3 haze = uHaze * (1.0 + 1.5 * low * low) + uGlow * pow(toMoon, 4.0) * low;
  float f = 1.0 - exp(-vD / 50000.0);
  f = max(f, (1.0 - smoothstep(${(BASE).toFixed(1)}, ${(BASE + 600).toFixed(1)}, vH)) * 0.18 * smoothstep(4000.0, 15000.0, vD));   // valley mist
  gl_FragColor = vec4(mix(c, haze, clamp(f, 0.0, 1.0)), 1.0);
}`;

export function create(ctx) {
  const root = new THREE.Group();
  root.name = 'terrain';
  root.scale.setScalar(S);
  ctx.scene.add(root);
  ctx.terrainRoot = root;   // dawn.js: the far runway lives here
  ctx.terrainHeight = (x, z) => (dem ? height(x, z - travel, 200) : BASE);
  const bin = (f) => fetch(new URL(`../../assets/terrain/${f}.bin`, import.meta.url)).then((r) => r.arrayBuffer());
  const img = new THREE.TextureLoader().loadAsync(new URL('../../assets/terrain/near-shade.webp', import.meta.url).href);
  const far = new THREE.TextureLoader().loadAsync(new URL('../../assets/terrain/far-shade.webp', import.meta.url).href);
  const p = Promise.all([bin('hindukush'), bin('hindukush-near'), img, far]).then(([a, b, t, f]) => {
    f.colorSpace = THREE.SRGBColorSpace;
    farTex = f;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, ctx.renderer.capabilities.getMaxAnisotropy());
    nearTex = t;
    dem = new Int16Array(a);
    near = new Int16Array(b);
    build(ctx, root);
  });
  (ctx.loading ||= []).push(p);
  const cam = new THREE.Vector3();
  let lastView = null;
  ctx.ground = { get travel() { return travel; }, set travel(v) { travel = v; } };   // read-only for others; shots set it
  return {
    update(dt) {
      // We're flying: the ground slides aft. Each cut to a new seat starts over the sharp satellite patch.
      if (ctx.view !== lastView) { lastView = ctx.view; travel = START; }
      travel += SPEED * Math.min(1, 0.15 + (END - travel) / 4000) * Math.min(dt, 0.1);
      // Drawn = eye + S * (true - eye): the range stays put in the world, scaled about wherever the camera is.
      ctx.camera.getWorldPosition(cam);
      root.position.copy(cam).multiplyScalar(1 - S);
      root.position.z += travel * S;
      root.position.y += (ctx.terrainLift || 0) * S;   // storm.js: deep in the cloud the ridges are much closer below than you'd think
    },
  };
}

function build(ctx, root) {
  const { H, X } = bakeHeights();
  const n = N + 1, hn = HN + 1, step = HN / N;
  const pos = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i, hi = i * step, hj = j * step;
      pos[k * 3] = X[hi]; pos[k * 3 + 1] = H[hj * hn + hi]; pos[k * 3 + 2] = X[hj];
      uv[k * 2] = hi / HN; uv[k * 2 + 1] = 1 - hj / HN;
    }
  }
  const idx = new Uint32Array(N * N * 6);
  let q = 0;
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
      idx.set([a, c, b, b, c, d], q); q += 6;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));

  const tex = farTex;   // tools/sat_far.py: the whole range, real snow, on this grid's stretched layout
  tex.anisotropy = Math.min(4, ctx.renderer.capabilities.getMaxAnisotropy());
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: tex }, uNear: { value: nearTex }, uS: { value: S }, uMoon: { value: MOON }, uExp: { value: 0.34 }, uDawn: { value: 0 }, uFlash: { value: 0 }, uTint: { value: new THREE.Color(0.62, 0.72, 0.9) },
      uHaze: { value: new THREE.Color(0.006, 0.008, 0.016) }, uGlow: { value: new THREE.Color(0.05, 0.055, 0.065) },
    },
    vertexShader: VS, fragmentShader: FS, fog: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;     // first opaque draw...
  mesh.onAfterRender = (r) => r.clearDepth();   // ...then out of everyone's way (it is really 2+ km off)
  root.add(mesh);
  ctx.benchTargets.terrain = { object: root, label: 'Mountains hidden' };
  (ctx.tint ||= {}).terrain = mat;   // dawn.js: time of day
  const v = villages(H, X, HN, ALT, height);
  root.add(v);
  ctx.tint.villages = v.material;   // dawn.js fades them out
}
