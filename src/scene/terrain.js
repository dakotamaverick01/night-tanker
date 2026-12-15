// Painted moonlit mountains: the REAL Hindu Kush (owner 15 Dec), from public elevation data baked by tools/dem.py into
// assets/terrain/hindukush.bin: the mouth of the Panjshir, flying south-west home to Bagram (ahead, ~47 km), the high
// range aft under the boom pod. Peaks 2-3.5 km below the jets (flying at ALT), valleys 5-6 km.
// One height grid (256x256 segments = 131k triangles, 1 draw, 0 lights) with a 2048² colour texture painted in code
// (baked moonlight, cast shadows, gullies, snow, faint brush dabs), its own haze, and village lights (1 draw).
// Trick: the grid is built at true size (out to ~66 km, spacing stretched away from the centre so the edge sits
// ~2° below the horizon) and drawn scaled down about the camera so it fits inside the far plane (4000). Scaling
// about the eye leaves the picture unchanged; the terrain is drawn first and then clears depth, so everything
// else (jets, clouds, the night-sky deck, haze) always draws over it, as it would at its true distance.
import * as THREE from 'three';

const N = 256;                 // geometry segments per side
const HN = 512;                // height / shading grid (texture base) segments per side
const TEX = 2048;
const A = 6000, B = 60000;     // stretch: x = A*u + B*u|u|^5 (u in -1..1) -> ~47 m spacing near, 66 km edge
const ALT = 7600;              // the jets' altitude above sea level (about FL250)
const BASE = 1500 - ALT;       // valley floors, scene metres
const DEM = { n: 768, half: 66000 };   // tools/dem.py grid (~172 m spacing)
const NEAR = { n: 768, half: 16000 };  // hindukush-near.bin: the close range at ~42 m, for crisp gullies under the pod
let dem = null, near = null;   // Int16Array of metres above sea level, filled in create()
const S = 3700 / (Math.SQRT2 * (A + B) + 2000);   // drawn scale about the camera
const MOON = new THREE.Vector3(-0.3, 0.2, 0.93).normalize();   // same as night-sky.js
const LIT = new THREE.Vector3(-0.3, 0.6, 0.93).normalize();     // painted light on the range: the moon, raised so peaks read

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
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const X = xi & 255, Y = yi & 255;
  const a = P[P[X] + Y], b = P[P[X + 1] + Y], c = P[P[X] + Y + 1], d = P[P[X + 1] + Y + 1];
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return ((a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v) / 255;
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

// Baked moonlight in linear-ish 0..1 colour per height texel, as r,g,b bytes (sRGB values for the canvas).
function bakeShade(H, X) {
  const n = HN + 1, out = new Uint8ClampedArray(n * n * 4);
  // Cast shadows: march from the moon side (+z) toward -z per column, the shadow line falling at the moon's slope.
  const tanE = LIT.y / Math.hypot(LIT.x, LIT.z);
  const shadow = new Float32Array(n * n);
  for (let i = 0; i < n; i++) {
    let sh = -1e9;
    for (let j = n - 1; j >= 0; j--) {
      const h = H[j * n + i];
      if (j < n - 1) sh -= tanE * (X[j + 1] - X[j]);
      shadow[j * n + i] = sstep(0, 60, sh - h);
      sh = Math.max(sh, h);
    }
  }
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const SNOW_L = [236, 242, 255], SNOW_D = [28, 46, 96], ROCK_L = [92, 90, 98], ROCK_D = [12, 15, 30], VALLEY = [8, 10, 20];   // photo of 15 Dec: white ridges, deep blue shade
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i, i0 = Math.max(i - 1, 0), i1 = Math.min(i + 1, HN), j0 = Math.max(j - 1, 0), j1 = Math.min(j + 1, HN);
      const gx = (H[j * n + i1] - H[j * n + i0]) / (X[i1] - X[i0]);
      const gz = (H[j1 * n + i] - H[j0 * n + i]) / (X[j1] - X[j0]);
      const il = 1 / Math.hypot(gx, 1, gz), nx = -gx * il, ny = il, nz = -gz * il;
      const h = H[k];
      let L = Math.max(0, nx * LIT.x + ny * LIT.y + nz * LIT.z) * 1.35 * (1 - 0.9 * shadow[k]);
      L = Math.min(1, L);
      L = Math.pow(L, 1.7);                                   // crisp: bright faces pop, shade falls away            // a painter's few values, not a smooth ramp
      const i2 = Math.max(i - 2, 0), i3 = Math.min(i + 2, HN), j2 = Math.max(j - 2, 0), j3 = Math.min(j + 2, HN);
      const cav = h - (H[j * n + i2] + H[j * n + i3] + H[j2 * n + i] + H[j3 * n + i]) / 4;   // <0 in gullies, >0 on spurs
      L *= Math.max(0.25, Math.min(1.25, 1 + cav / 45));      // dark gullies, bright spurs: the crisp look of the photo
      const steep = 1 - ny;
      const grain = vnoise(i * 0.21, j * 0.21) - 0.5;
      const streak = vnoise(i * 0.9, j * 0.12) - 0.5;          // gullies: snow streaks down the steep faces
      const snow = sstep(2050 - ALT, 2400 - ALT, h + grain * 250) * (1 - sstep(0.34, 0.6, steep + grain * 0.12 + streak * 0.4));
      let c = lerp3(lerp3(ROCK_D, ROCK_L, L), lerp3(SNOW_D, SNOW_L, L), snow);
      const low = sstep(BASE, BASE + 500, h);
      c = lerp3(VALLEY, c, 0.35 + 0.65 * low);
      out[k * 4] = c[0]; out[k * 4 + 1] = c[1]; out[k * 4 + 2] = c[2]; out[k * 4 + 3] = 255;
    }
  }
  return out;
}

function paint(H, X) {
  const n = HN + 1;
  const base = bakeShade(H, X);
  const small = document.createElement('canvas');
  small.width = small.height = n;
  small.getContext('2d').putImageData(new ImageData(base, n, n), 0, 0);
  const cv = document.createElement('canvas');
  cv.width = cv.height = TEX;
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(small, 0, 0, TEX, TEX);
  // Faint brush dabs along contours (rock) or down the fall line (snow), coloured from the base under them.
  let s = 777;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  g.lineCap = 'round';
  const sc = HN / TEX;
  for (let m = 0; m < 34000; m++) {
    const x = rnd() * TEX, y = rnd() * TEX;
    const i = Math.min(HN - 1, Math.max(1, Math.round(x * sc))), j = Math.min(HN - 1, Math.max(1, Math.round(y * sc)));
    const k = j * n + i;
    const gx = H[k + 1] - H[k - 1], gz = H[k + n] - H[k - n];
    const bright = base[k * 4 + 1] > 120;
    let ang = Math.atan2(gz, gx) + (bright ? 0 : Math.PI / 2) + (rnd() - 0.5) * 0.5;
    const len = 5 + rnd() * 14, w = 1.2 + rnd() * 3;
    const jit = (rnd() - 0.5) * 26;
    const r = base[k * 4] + jit, gg = base[k * 4 + 1] + jit, b = base[k * 4 + 2] + jit * 1.2;
    g.strokeStyle = `rgba(${r | 0},${gg | 0},${b | 0},${0.18 + rnd() * 0.2})`;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x - Math.cos(ang) * len * 0.5, y - Math.sin(ang) * len * 0.5);
    g.lineTo(x + Math.cos(ang) * len * 0.5, y + Math.sin(ang) * len * 0.5);
    g.stroke();
  }
  return cv;
}

const VS = /* glsl */ `
uniform float uS;
varying vec2 vU;
varying float vD, vH;
varying vec3 vDir;
void main() {
  vU = uv;
  vH = position.y;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vec3 d = w.xyz - cameraPosition;
  vD = length(d) / uS;            // true distance
  vDir = d;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FS = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uMoon, uHaze, uGlow, uTint;
uniform float uExp;
varying vec2 vU;
varying float vD, vH;
varying vec3 vDir;
void main() {
  vec3 c = texture2D(uMap, vU).rgb * uExp * uTint;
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
  ctx.terrainHeight = (x, z) => (dem ? height(x, z, 200) : BASE);
  const bin = (f) => fetch(new URL(`../../assets/terrain/${f}.bin`, import.meta.url)).then((r) => r.arrayBuffer());
  const p = Promise.all([bin('hindukush'), bin('hindukush-near')]).then(([a, b]) => {
    dem = new Int16Array(a);
    near = new Int16Array(b);
    build(ctx, root);
  });
  (ctx.loading ||= []).push(p);
  const cam = new THREE.Vector3();
  return {
    update() {
      // Drawn = eye + S * (true - eye): the range stays put in the world, scaled about wherever the camera is.
      ctx.camera.getWorldPosition(cam);
      root.position.copy(cam).multiplyScalar(1 - S);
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

  const tex = new THREE.CanvasTexture(paint(H, X));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, ctx.renderer.capabilities.getMaxAnisotropy());
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: tex }, uS: { value: S }, uMoon: { value: MOON }, uExp: { value: 0.52 }, uTint: { value: new THREE.Color(1, 1, 1) },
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
  const v = villages(H, X);
  root.add(v);
  ctx.tint.villages = v.material;   // dawn.js fades them out
}

// Village lights: little orange clusters strung along the valley floors (as in the owner's pod photo), 1 draw.
// Drawn just before the terrain (renderOrder -101) and lifted a little, so ridges in front hide them.
function villages(H, X) {
  const n = HN + 1, pts = [], col = [];
  let s = 4711;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const lo = (i, j, r) => { let m = 1e9; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) m = Math.min(m, H[(j + b) * n + i + a]); return m; };
  for (let j = 6; j < HN - 6; j++) {
    for (let i = 6; i < HN - 6; i++) {
      const x = X[i], z = X[j], h = H[j * n + i];
      if (Math.max(Math.abs(x), Math.abs(z)) > 45000 || h > 2300 - ALT) continue;
      if (h - lo(i, j, 5) > 30 || rnd() > 0.05) continue;        // valley floor only, a few spots
      const big = rnd() < 0.2, m = big ? 8 + rnd() * 20 : 1 + rnd() * 5, r = big ? 450 : 160;
      for (let q = 0; q < m; q++) {
        const px = x + (rnd() - 0.5) * r, pz = z + (rnd() - 0.5) * r;
        pts.push(px, height(px, pz, 200) + 25, pz);
        const k = 1.6 + rnd() * 2.4;
        col.push(k, k * (0.42 + rnd() * 0.2), k * 0.1);
      }
      if (pts.length > 6000) break;
    }
    if (pts.length > 6000) break;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const p = new THREE.Points(geo, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, fog: false, transparent: true }));
  p.frustumCulled = false;
  p.renderOrder = -101;
  return p;
}
