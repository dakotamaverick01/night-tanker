// The night outside on the way in (owner 14 Dec: "so dark at the beginning there's not anything to really see"
// from the rear turret). Three cheap layers, all in the world (ctx.scene), 3 draws, 0 lights:
//  1. Stars: ~1,800 points on a far dome that follows the camera, a denser Milky Way band, a few bright ones
//     that twinkle.
//  2. A low moon behind and to port, with a soft halo.
//  3. A moonlit broken cloud deck ~650 m below, behind the aircraft only (fades out ahead, so the nose and
//     cockpit never see it over the town) and only while the target is still far ahead (gone by the run-up,
//     so the burning city behind us in the final shot is clear).
import * as THREE from 'three';

const R = 3600;   // inside the camera far plane (4000, renderer.js)
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function seeded(seed) {
  let s = seed | 0;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

const STAR_VS = /* glsl */ `
attribute vec2 aM;   // x = size, y = twinkle phase (negative = steady)
uniform float uTime, uPr, uFade;
varying float vA;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float tw = aM.y < 0.0 ? 1.0 : 0.9 + 0.1 * sin(uTime * (0.8 + fract(aM.y) * 1.2) + aM.y * 9.0);   // owner: barely-there shimmer
  vA = uFade * tw * smoothstep(-0.06, 0.12, normalize(position).y);   // fade into the haze at the horizon; dawn fades all
  gl_PointSize = max(1.0, aM.x * min(uPr, 2.0));   // owner: tiny sharp points, not blobs, at any pixel ratio
  gl_Position = projectionMatrix * mv;
}`;
const STAR_FS = /* glsl */ `
varying float vA;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = dot(d, d) * 4.0;
  if (r > 1.0) discard;
  float a = vA * (exp(-r * 6.0) + 0.15 * (1.0 - r));
  gl_FragColor = vec4(vec3(0.86, 0.9, 1.0) * a * 0.9, 1.0);   // below the bloom threshold: no halos (owner's run)
}`;

const MOON_FS = /* glsl */ `
uniform sampler2D uTex; uniform float uLoaded, uHalo;
varying vec2 vU;
void main() {
  vec2 d = (vU - 0.5) * 2.0;
  float r = length(d);
  float disc = smoothstep(0.13, 0.122, r);
  vec3 tex = texture2D(uTex, d / 0.262 + 0.5).rgb;          // NASA LRO nearside mosaic (public domain), Stage A round 2
  vec3 face = mix(vec3(0.9), pow(tex, vec3(1.15)) * 1.9, uLoaded);
  float halo = (exp(-r * 6.0) * 0.16 + exp(-r * 16.0) * 0.4) * uHalo;
  vec3 c = vec3(0.96, 0.97, 1.0) * face * disc * 0.8 + vec3(0.55, 0.62, 0.8) * halo * (1.0 - disc);
  gl_FragColor = vec4(c, 1.0);
}`;
// Stage A: the Milky Way glow (tools/sky.py, equirectangular), dust lanes and all. One draw, fades with the stars.
const MW_VS = /* glsl */ `
varying vec3 vD;
void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const MW_FS = /* glsl */ `
uniform sampler2D uTex; uniform float uFade, uGain; uniform vec3 uMoon;
varying vec3 vD;
void main() {
  vec3 d = normalize(vD);
  vec2 uv = vec2(atan(d.x, d.z) / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.1415927 + 0.5);
  float hz = smoothstep(-0.04, 0.2, d.y);
  // Mac run: the sky over the cockpit horizon was pure black. Moonlit air: a faint navy band low down, a little
  // brighter on the moon's side, fading to black overhead.
  float up = max(d.y, 0.0), mo = pow(max(dot(normalize(d.xz), normalize(uMoon.xz)), 0.0), 2.0);
  vec3 glow = vec3(0.008, 0.013, 0.03) * (exp(-up * 7.0) + 0.25 * exp(-up * 2.0)) * (1.0 + 1.2 * mo) * smoothstep(-0.12, 0.0, d.y);
  gl_FragColor = vec4((texture2D(uTex, uv).rgb * uGain * hz + glow) * uFade, 1.0);
}`;
const PLAIN_VS = /* glsl */ `
varying vec2 vU;
void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const CLOUD_VS = /* glsl */ `
varying vec3 vW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const CLOUD_FS = /* glsl */ `
uniform float uDeck, uTime;
uniform vec3 uMoonDir;
varying vec3 vW;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec2 p = vW.xz * 0.0011 + vec2(0.0, uTime * 0.004);
  float c = n(p) * 0.55 + n(p * 2.3 + 7.1) * 0.3 + n(p * 5.1 - 3.7) * 0.15;
  float cover = smoothstep(0.5, 0.72, c);
  float dist = length(vW.xz);
  float behind = smoothstep(-300.0, 1400.0, vW.z);          // only behind us
  float far = 1.0 - smoothstep(2200.0, 3800.0, dist);       // into the haze
  // Moon glade: brighter where the tops face the moon, a soft sheen toward it.
  vec3 toCam = normalize(cameraPosition - vW);
  float glade = pow(max(0.0, dot(reflect(-uMoonDir, vec3(0, 1, 0)), toCam)), 40.0);
  vec3 col = vec3(0.075, 0.085, 0.115) * (0.5 + 0.8 * c) + vec3(0.32, 0.32, 0.3) * glade;
  float a = cover * behind * far * uDeck;
  gl_FragColor = vec4(col * a, a * 0.9);
}`;

export function create(ctx) {
  const rand = seeded(19440214);
  const root = new THREE.Group();
  root.name = 'nightSky';
  ctx.scene.add(root);

  // 1. Stars.
  const N = 1500;   // Stage B fix: sparse (owner: absurd)
  const pos = new Float32Array(N * 3), meta = new Float32Array(N * 2);
  const band = new THREE.Vector3(0.1, 0.6, -0.8).normalize();   // Milky Way pole (= tools/sky.py)
  const v = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    const inBand = i < N * 0.3;
    for (let k = 0; k < 20; k++) {
      v.set(rand() * 2 - 1, rand() * 1.05 - 0.05, rand() * 2 - 1).normalize();
      if (!inBand || Math.abs(v.dot(band)) < 0.16) break;
    }
    v.multiplyScalar(R);
    pos.set([v.x, v.y, v.z], i * 3);
    const bright = rand() < 0.01;   // polish: fewer, smaller bright stars (they bloomed into orange blobs)
    meta[i * 2] = bright ? 1.8 + rand() * 0.6 : 0.8 + rand() * rand() * 0.9;
    meta[i * 2 + 1] = bright || rand() < 0.3 ? rand() * 6 : -1;
  }
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sGeo.setAttribute('aM', new THREE.BufferAttribute(meta, 2));
  const sMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPr: { value: ctx.renderer.getPixelRatio() }, uFade: { value: 1 } },
    vertexShader: STAR_VS, fragmentShader: STAR_FS,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  });
  const stars = new THREE.Points(sGeo, sMat);
  stars.frustumCulled = false;
  stars.renderOrder = -10;
  root.add(stars);

  // 2. Moon: low, behind us and a little to one side, so the rear gunner sees it over the cloud deck.
  const moonDir = new THREE.Vector3(-0.3, 0.2, 0.93).normalize();
  ctx.moonDir = moonDir;   // Stage A: the moon shot (main.js) moves it behind the tanker for that view only
  const loader = new THREE.TextureLoader();
  const moonU = { uTex: { value: null }, uLoaded: { value: 0 }, uHalo: { value: 1 } };
  loader.load('assets/sky/moon.jpg', (t) => { t.colorSpace = THREE.SRGBColorSpace; moonU.uTex.value = t; moonU.uLoaded.value = 1; });
  const mwU = { uTex: { value: null }, uFade: sMat.uniforms.uFade, uGain: { value: 0 }, uMoon: { value: moonDir } };
  loader.load('assets/sky/milkyway.jpg', (t) => { t.colorSpace = THREE.SRGBColorSpace; mwU.uTex.value = t; mwU.uGain.value = 0.1; });
  const mw = new THREE.Mesh(new THREE.SphereGeometry(R * 0.98, 32, 16), new THREE.ShaderMaterial({
    uniforms: mwU, vertexShader: MW_VS, fragmentShader: MW_FS, side: THREE.BackSide,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  mw.frustumCulled = false; mw.renderOrder = -10;
  root.add(mw);
  const moon = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: moonU, vertexShader: PLAIN_VS, fragmentShader: MOON_FS,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  moon.scale.setScalar(R * 0.24);
  moon.frustumCulled = false;
  moon.renderOrder = -9;
  root.add(moon);

  // 3. Cloud deck.
  const cMat = new THREE.ShaderMaterial({
    uniforms: { uDeck: { value: 0 }, uTime: { value: 0 }, uMoonDir: { value: moonDir } },
    vertexShader: CLOUD_VS, fragmentShader: CLOUD_FS,
    transparent: true, depthWrite: false, fog: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000).rotateX(-Math.PI / 2), cMat);
  deck.position.y = -4700;   // broken cloud in the Hindu Kush valleys, under the peaks (terrain.js: real ground)
  deck.frustumCulled = false;
  deck.renderOrder = -8;
  root.add(deck);

  Object.assign(ctx.tint ||= {}, { stars: sMat, moon, deck: cMat });   // dawn.js: time of day
  return {
    update(dt, t) {
      const c = ctx.camera.position;
      const F = ctx.starFade || {}; sMat.uniforms.uFade.value = (F.dawn ?? 1) * (F.storm ?? 1); stars.visible = sMat.uniforms.uFade.value > 0.01;
      stars.position.copy(c); mw.position.copy(c); mw.visible = mwU.uFade.value > 0.01 && !ctx.skyStrip;   // a painted sky (backdrop.js) replaces it
      moon.position.copy(c).addScaledVector(moonDir, R * 0.95);
      moon.quaternion.copy(ctx.camera.quaternion); moonU.uHalo.value = ctx.moonHalo ?? 1; moon.scale.setScalar(R * 0.24 * (ctx.moonScale || 1));
      sMat.uniforms.uTime.value = t;
      // The deck is there on the way in, and gone before the run-up (travel = metres to the aiming point).
      const travel = ctx.raid ? ctx.raid.travel : 6000;
      const k = sstep(3800, 6500, travel);
      cMat.uniforms.uDeck.value = k;
      cMat.uniforms.uTime.value = t;
      deck.visible = k > 0.003;
    },
  };
}
