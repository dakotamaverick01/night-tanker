// Painted moonlit mountains (NEON-001 item 7): a range ~2-3 km below, filling the lower view to the horizon.
// One height grid (256x256 segments = 131k triangles, 1 draw, 0 lights) with a 2048² colour texture painted in code
// (baked moonlight, cast shadows, snow on the ridges, brush strokes) and its own exponential haze.
// Trick: the grid is built at true size (out to ~66 km, spacing stretched away from the centre so the edge sits
// ~2° below the horizon) and drawn scaled down about the camera so it fits inside the far plane (4000). Scaling
// about the eye leaves the picture unchanged; the terrain is drawn first and then clears depth, so everything
// else (jets, clouds, the night-sky deck, haze) always draws over it, as it would at its true distance.
import * as THREE from 'three';

const N = 256;                 // geometry segments per side
const HN = 512;                // height / shading grid (texture base) segments per side
const TEX = 2048;
const A = 6000, B = 60000;     // stretch: x = A*u + B*u|u|^5 (u in -1..1) -> ~47 m spacing near, 66 km edge
const BASE = -2600, TOP = -1500;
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

// Height (true metres) at true world x, z. `foot` = sample spacing: octaves finer than that fade out (no aliasing).
function height(x, z, foot) {
  const px = x / 6000, pz = z / 6000;
  const wx = px + (vnoise(px * 0.7 + 3.1, pz * 0.7) - 0.5) * 0.9;
  const wz = pz + (vnoise(px * 0.7, pz * 0.7 + 8.3) - 0.5) * 0.9;
  const mass = vnoise(px * 0.35 + 11, pz * 0.35 - 4);
  let sum = 0, amp = 0.55, f = 1, w = 1, norm = 0;
  for (let o = 0; o < 8; o++) {
    const lam = 6000 / f;
    const fade = sstep(2.5 * foot, 5 * foot, lam);
    if (fade <= 0) break;
    let r = 1 - Math.abs(gnoise(wx * f + o * 17.3, wz * f - o * 9.1));
    r = r * r * w;
    w = Math.min(1, r * 2.0);
    sum += r * amp * fade; norm += amp;
    amp *= 0.52; f *= 2.03;
  }
  const k = Math.min(1, Math.max(0, sum - 0.12) / 0.6 * (0.55 + 0.8 * mass));
  // Matte-painting cheat: far ranges stand taller, so the skyline below the horizon is jagged, not a flat plain.
  return Math.min(-650, BASE + (TOP - BASE) * k * (1 + 1.7 * sstep(6000, 45000, Math.hypot(x, z))));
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
  const tanE = MOON.y / Math.hypot(MOON.x, MOON.z);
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
  const SNOW_L = [205, 216, 240], SNOW_D = [48, 62, 104], ROCK_L = [78, 82, 98], ROCK_D = [18, 22, 40], VALLEY = [7, 9, 18];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i, i0 = Math.max(i - 1, 0), i1 = Math.min(i + 1, HN), j0 = Math.max(j - 1, 0), j1 = Math.min(j + 1, HN);
      const gx = (H[j * n + i1] - H[j * n + i0]) / (X[i1] - X[i0]);
      const gz = (H[j1 * n + i] - H[j0 * n + i]) / (X[j1] - X[j0]);
      const il = 1 / Math.hypot(gx, 1, gz), nx = -gx * il, ny = il, nz = -gz * il;
      const h = H[k];
      let L = Math.max(0, nx * MOON.x + ny * MOON.y + nz * MOON.z) * 1.6 * (1 - 0.85 * shadow[k]);
      L = Math.min(1, L);
      L = L + (Math.round(L * 4) / 4 - L) * 0.45;            // a painter's few values, not a smooth ramp
      const steep = 1 - ny;
      const grain = vnoise(i * 0.21, j * 0.21) - 0.5;
      const snow = sstep(-2050, -1820, h - 900 * sstep(6000, 45000, Math.hypot(X[i], X[j])) + grain * 220) * (1 - sstep(0.32, 0.55, steep + grain * 0.1));
      let c = lerp3(lerp3(ROCK_D, ROCK_L, L), lerp3(SNOW_D, SNOW_L, L), snow);
      const low = sstep(BASE, BASE + 450, h);
      c = lerp3(VALLEY, c, 0.25 + 0.75 * low);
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
  // Brush strokes: short dabs along the contours (rock) or down the fall line (snow gullies), coloured from the
  // painted base under them, so the surface reads as laid-in paint rather than a photo.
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
    g.strokeStyle = `rgba(${r | 0},${gg | 0},${b | 0},${0.35 + rnd() * 0.3})`;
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
uniform vec3 uMoon, uHaze, uGlow;
uniform float uExp;
varying vec2 vU;
varying float vD, vH;
varying vec3 vDir;
void main() {
  vec3 c = texture2D(uMap, vU).rgb * uExp;
  vec3 v = normalize(vDir);
  float toMoon = max(0.0, dot(normalize(v.xz), normalize(uMoon.xz)));
  float low = 1.0 - smoothstep(0.0, 0.25, -v.y);    // near the horizon: a paler moonlit band
  vec3 haze = uHaze * (1.0 + 1.5 * low * low) + uGlow * pow(toMoon, 4.0) * low;
  float f = 1.0 - exp(-vD / 13000.0);
  f = max(f, (1.0 - smoothstep(-2600.0, -2150.0, vH)) * 0.45 * smoothstep(1500.0, 9000.0, vD));   // valley mist
  gl_FragColor = vec4(mix(c, haze, clamp(f, 0.0, 1.0)), 1.0);
}`;

export function create(ctx) {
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
      uMap: { value: tex }, uS: { value: S }, uMoon: { value: MOON }, uExp: { value: 0.26 },
      uHaze: { value: new THREE.Color(0.006, 0.008, 0.016) }, uGlow: { value: new THREE.Color(0.05, 0.055, 0.065) },
    },
    vertexShader: VS, fragmentShader: FS, fog: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;     // first opaque draw...
  mesh.onAfterRender = (r) => r.clearDepth();   // ...then out of everyone's way (it is really 2+ km off)
  const root = new THREE.Group();
  root.name = 'terrain';
  root.scale.setScalar(S);
  root.add(mesh);
  ctx.scene.add(root);
  ctx.benchTargets.terrain = { object: root, label: 'Mountains hidden' };
  (ctx.tint ||= {}).terrain = mat; ctx.terrainRoot = root;   // dawn.js: time of day; the far runway lives here

  const cam = new THREE.Vector3();
  return {
    update() {
      // Drawn = eye + S * (true - eye): the range stays put in the world, scaled about wherever the camera is.
      ctx.camera.getWorldPosition(cam);
      root.position.copy(cam).multiplyScalar(1 - S);
    },
  };
}
