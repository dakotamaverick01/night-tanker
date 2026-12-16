// Cloud wisps (NEON-001 item 6): the overdraw test. 36 soft moonlit billboards drifting aft past and between the
// jets at their height, wrapping round when they leave, a few big ones close enough to fill much of any view; plus
// a thin streaky haze layer down over the mountains. Keeps night-sky.js (stars, moon, cloud deck) as it is.
// Cost: 2 draws (one instanced billboard set, sorted back-to-front on the CPU each frame; one haze plane),
// 74 triangles, 0 lights, one 512² generated texture (2x2 atlas of cloud shapes). No depth writes.
import * as THREE from 'three';

const COUNT = 36;
const BIG = 9;                          // the first BIG clouds are the screen-fillers
const Z0 = -60, Z1 = 80;                // drift span (+Z is aft): they enter ahead and wrap round behind
const MOON = new THREE.Vector3(-0.3, 0.2, 0.93).normalize();   // same as night-sky.js

function seeded(seed) {
  let s = seed | 0;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

// Small value noise for the texture.
const P = new Uint8Array(512);
{
  const r = seeded(4242), p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
}
function vn(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, X = xi & 255, Y = yi & 255;
  const a = P[P[X] + Y], b = P[P[X + 1] + Y], c = P[P[X] + Y + 1], d = P[P[X + 1] + Y + 1];
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return ((a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v) / 255;
}
const fbm = (x, y) => vn(x, y) * 0.5 + vn(x * 2.1 + 5.2, y * 2.1) * 0.27 + vn(x * 4.3, y * 4.3 + 1.7) * 0.15 + vn(x * 8.7 + 3, y * 8.7) * 0.08;

// 2x2 atlas, 256² per cell. R = density (soft, wispy edges), G = top-lit shading (lighter where the cloud above
// is thin, so the crowns catch the moon and the bellies stay dark).
function cloudTexture() {
  const S = 512, C = 256, rnd = seeded(7031);
  const dens = new Float32Array(S * S);
  for (let cell = 0; cell < 4; cell++) {
    const ox = (cell & 1) * C, oy = (cell >> 1) * C;
    const puffs = [];
    const n = 10 + Math.floor(rnd() * 8), stretch = 0.55 + rnd() * 0.35;
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.27;
      puffs.push([0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r * stretch, 0.07 + rnd() * 0.11, 0.5 + rnd() * 0.5]);
    }
    for (let y = 0; y < C; y++) {
      for (let x = 0; x < C; x++) {
        const u = x / C, v = y / C;
        let s = 0;
        for (const [px, py, pr, pw] of puffs) { const dx = u - px, dy = v - py; s += pw * Math.exp(-(dx * dx + dy * dy) / (pr * pr)); }
        const edge = Math.min(u, v, 1 - u, 1 - v);
        const nz = fbm(u * 5 + cell * 13, v * 5);
        const d = Math.max(0, Math.min(1, (s * (0.45 + 1.1 * nz) - 0.3) * 1.25)) * Math.min(1, edge * 12);
        dens[(oy + y) * S + ox + x] = d;
      }
    }
  }
  const img = new ImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const k = y * S + x, d = dens[k];
      let above = 0;                     // density stacked above this texel (canvas y grows downward)
      for (let j = 1; j <= 5; j++) { const yy = y - j * 6; if (yy >= 0 && (yy >> 8) === (y >> 8)) above += dens[yy * S + x]; }
      img.data[k * 4] = d * 255;
      img.data[k * 4 + 1] = Math.max(0, 1 - above * 0.32) * 255;
      img.data[k * 4 + 2] = 0;
      img.data[k * 4 + 3] = 255;
    }
  }
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  cv.getContext('2d').putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;   // data, not colour
  return tex;
}

const VS = /* glsl */ `
attribute vec4 iA;   // world centre xyz, size (m)
attribute vec4 iB;   // roll, opacity, aspect, atlas cell
uniform vec3 uMoon;
varying vec2 vU;
varying float vA, vSide, vFwd;
void main() {
  vec4 mv = viewMatrix * vec4(iA.xyz, 1.0);
  float c = cos(iB.x), s = sin(iB.x);
  vec2 q = position.xy * vec2(iB.z, 1.0) * iA.w;
  vec2 r = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
  mv.xy += r;
  vU = (uv + vec2(mod(iB.w, 2.0), floor(iB.w * 0.5))) * 0.5;
  // Fade out as the camera gets inside one (no pop), and at both ends of the drift span (no pop on wrap).
  float d = length(mv.xyz);
  float ends = smoothstep(${Z0.toFixed(1)}, ${(Z0 + 14).toFixed(1)}, iA.z) * (1.0 - smoothstep(${(Z1 - 14).toFixed(1)}, ${Z1.toFixed(1)}, iA.z));
  vA = iB.y * ends * smoothstep(0.1 * iA.w, 0.5 * iA.w, d);
  vec2 md = (viewMatrix * vec4(uMoon, 0.0)).xy;
  vSide = dot(position.xy * 2.0, normalize(md + 1e-4));     // -1..1: which side of the cloud faces the moon
  vFwd = pow(max(0.0, dot(normalize(iA.xyz - cameraPosition), uMoon)), 5.0);   // looking toward the moon: silver
  gl_Position = projectionMatrix * mv;
}`;
const FS = /* glsl */ `
uniform sampler2D uTex;
uniform vec3 uDark, uLit, uSilver;
varying vec2 vU;
varying float vA, vSide, vFwd;
void main() {
  vec2 t = texture2D(uTex, vU).rg;
  float a = t.r * vA;
  if (a < 0.003) discard;
  float lit = clamp(0.15 + 0.6 * t.g + 0.35 * vSide, 0.0, 1.0);
  vec3 col = mix(uDark, uLit, lit) + uSilver * vFwd * smoothstep(0.0, 0.3, t.r) * (1.0 - t.r) * (0.4 + 0.6 * t.g);   // thin parts glow toward the moon (polish: no bright ring at the card edge)
  gl_FragColor = vec4(col * a, a);
}`;

const HAZE_VS = /* glsl */ `
varying vec3 vW;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const HAZE_FS = /* glsl */ `
uniform float uTime;
uniform vec3 uMoon, uCol;
varying vec3 vW;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec2 p = vW.xz * vec2(0.0016, 0.0007) + vec2(0.0, uTime * 0.012);   // streaky, drifting slowly aft
  float c = n(p) * 0.6 + n(p * 2.7 + 3.1) * 0.28 + n(p * 6.3 - 1.7) * 0.12;
  vec3 toCam = normalize(cameraPosition - vW);
  float d = length(vW.xz - cameraPosition.xz);
  float far = 1.0 - smoothstep(2400.0, 3700.0, d);
  float glade = pow(max(0.0, dot(reflect(-uMoon, vec3(0, 1, 0)), toCam)), 12.0);
  float a = (0.07 + 0.3 * smoothstep(0.35, 0.8, c)) * far;
  vec3 col = uCol * (0.7 + 0.6 * c) + vec3(0.12, 0.12, 0.13) * glade;
  gl_FragColor = vec4(col * a, a);
}`;

const blend = { transparent: true, depthWrite: false, fog: false,
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

export function create(ctx) {
  const rand = seeded(55331);
  const root = new THREE.Group();
  root.name = 'cloud';
  ctx.scene.add(root);

  // State per cloud: position, size, speed, roll, opacity, aspect, cell.
  const cl = [];
  for (let i = 0; i < COUNT; i++) {
    const big = i < BIG;
    cl.push({
      p: new THREE.Vector3((rand() * 2 - 1) * 40, -25 + rand() * 35, Z0 + rand() * (Z1 - Z0)),
      size: big ? 34 + rand() * 30 : 9 + rand() * 18,
      speed: 9 + rand() * 7,
      roll: (rand() - 0.5) * 0.5,
      op: big ? 0.36 + rand() * 0.2 : 0.3 + rand() * 0.35,
      aspect: 1.3 + rand() * 0.9,
      cell: Math.floor(rand() * 4),
      d: 0,
    });
  }
  // A couple of the big ones start right in the sight lines: between the pod and the receiver, and around the jets.
  cl[0].p.set(-6, -10, 22); cl[1].p.set(12, -4, 38); cl[2].p.set(-14, -18, 8);

  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geo.index = quad.index;
  geo.setAttribute('position', quad.getAttribute('position'));
  geo.setAttribute('uv', quad.getAttribute('uv'));
  const iA = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const iB = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 4), 4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('iA', iA);
  geo.setAttribute('iB', iB);
  geo.instanceCount = COUNT;

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTex: { value: cloudTexture() }, uMoon: { value: MOON },
      uDark: { value: new THREE.Color(0.035, 0.04, 0.056) },
      uLit: { value: new THREE.Color(0.13, 0.14, 0.17) },
      uSilver: { value: new THREE.Color(0.15, 0.15, 0.17) },
    },
    vertexShader: VS, fragmentShader: FS, ...blend,
  });
  const wisps = new THREE.Mesh(geo, mat);
  wisps.frustumCulled = false;
  wisps.renderOrder = 5;   // after the other see-through effects near the jets
  root.add(wisps);

  // Thin haze layer over the mountains, under the night-sky cloud deck (-650), following the camera.
  const hazeMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uMoon: { value: MOON }, uCol: { value: new THREE.Color(0.04, 0.047, 0.066) } },
    vertexShader: HAZE_VS, fragmentShader: HAZE_FS, ...blend,
  });
  const haze = new THREE.Mesh(new THREE.PlaneGeometry(7600, 7600).rotateX(-Math.PI / 2), hazeMat);
  haze.position.y = -5600;   // valley haze, under the cloud deck
  haze.frustumCulled = false;
  haze.renderOrder = -8.5;   // drawn before the deck above it
  root.add(haze);
  Object.assign(ctx.tint ||= {}, { wisps: mat, haze: hazeMat });   // dawn.js: time of day

  ctx.benchTargets.cloud = { object: root, label: 'Cloud hidden' };
  if (new URLSearchParams(location.search).get('clouds') === '0') root.visible = false;   // review: mountains alone

  // How much near cloud: thin on a clear night (owner's photo, 15 Dec); the story turns it up for the A-10 drag.
  ctx.weather ||= { cloud: 0.3 };
  const cam = new THREE.Vector3();
  const order = cl.slice();
  return {
    update(dt, t) {
      ctx.camera.getWorldPosition(cam);
      for (const c of cl) {
        c.p.z += c.speed * dt;
        if (c.p.z > Z1) {   // wrap round: back in ahead, at a fresh spot
          c.p.z -= Z1 - Z0;
          c.p.x = (rand() * 2 - 1) * 40;
          c.p.y = -25 + rand() * 35;
        }
        c.d = c.p.distanceToSquared(cam);
      }
      order.sort((a, b) => b.d - a.d);   // back to front
      const A = iA.array, B = iB.array, amt = ctx.weather.cloud;
      for (let i = 0; i < COUNT; i++) {
        const c = order[i];
        A[i * 4] = c.p.x; A[i * 4 + 1] = c.p.y; A[i * 4 + 2] = c.p.z; A[i * 4 + 3] = c.size;
        B[i * 4] = c.roll; B[i * 4 + 1] = c.op * amt; B[i * 4 + 2] = c.aspect; B[i * 4 + 3] = c.cell;
      }
      iA.needsUpdate = true;
      iB.needsUpdate = true;
      haze.position.x = cam.x;
      haze.position.z = cam.z;
      hazeMat.uniforms.uTime.value = t;
    },
  };
}
