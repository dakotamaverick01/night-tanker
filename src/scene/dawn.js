// Time of day (Claude, Stage 2 step 2 draft): night -> dawn for beat 6, plus the far runway at the end.
// ctx.tod: 0 = full night (Stage 1 look, unchanged), 1 = civil dawn just before sunrise. ?tod=0..1 for review;
// the director (step 3) will animate it. Every module keeps its own night look; they share their materials and
// lights in ctx.tint and this file blends them towards dawn. Adds a sky dome (1 draw: a gradient, a warm band
// where the sun is coming, the moon side still blue) and the runway (1 draw: Bagram's edge, approach and threshold
// lights ~47 km ahead, drawn with the mountains so ridges hide it). Cost: 2 draws, ~0.1 ms, 0 lights.
import * as THREE from 'three';

const SUN = new THREE.Vector3(0.55, 0.02, 0.83).normalize();   // aft and to starboard: in the pod's view

const SKY_VS = /* glsl */ `
varying vec3 vDir;
void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SKY_FS = /* glsl */ `
uniform vec3 uSun, uZen, uHor, uGlow;
uniform float uK;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float up = clamp(d.y, -0.1, 1.0), toSun = max(0.0, dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(uSun.x, 0.0, uSun.z))));
  vec3 c = mix(uHor, uZen, pow(smoothstep(-0.05, 0.6, up), 0.6));
  float band = exp(-max(up, 0.0) * 9.0) * pow(toSun, 3.0);
  c += uGlow * band + uGlow * 0.35 * exp(-max(up, 0.0) * 3.0) * pow(toSun, 8.0);
  gl_FragColor = vec4(c * uK, 1.0);
}`;

const L = (a, b, k) => a + (b - a) * k;
function blendColor(target, night, dawn, k) { target.copy(night).lerp(dawn, k); }

export function create(ctx) {
  const q = new URLSearchParams(location.search);
  ctx.tod = Math.max(0, Math.min(1, Number(q.get('tod') ?? 0)));
  const T = (ctx.tint ||= {});

  // Sky dome: drawn first, behind the stars (additive) and everything else.
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { uSun: { value: SUN }, uK: { value: 0 }, uZen: { value: new THREE.Color(0.05, 0.09, 0.2) },
      uHor: { value: new THREE.Color(0.32, 0.33, 0.42) }, uGlow: { value: new THREE.Color(1.3, 0.55, 0.22) } },
    vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(3500, 32, 16), skyMat);
  dome.frustumCulled = false; dome.renderOrder = -200;
  ctx.scene.add(dome);

  // Far runway: Bagram, ~47 km ahead on the Shomali plain (the A-10's way home). Edge lights (white), approach bar (white), green threshold, red end.
  let runway = null;
  if (ctx.terrainRoot) {
    const pts = [], col = [], add = (x, y, z, c) => { pts.push(x, y, z); col.push(...c); };
    const O = new THREE.Vector3(500, 1479 - 7600 + 3, -46700), ang = 0.227,   // Bagram, runway 03/21 (tools/dem.py)
    ca = Math.cos(ang), sa = Math.sin(ang);
    const at = (u, v, c) => add(O.x + u * ca + v * sa, O.y, O.z - u * sa + v * ca, c);
    for (let v = 0; v <= 3000; v += 60) { at(-25, v, [0.8, 0.75, 0.6]); at(25, v, [0.8, 0.75, 0.6]); }
    for (let u = -20; u <= 20; u += 5) { at(u, 0, [0.2, 1.6, 0.4]); at(u, 3000, [1.6, 0.15, 0.1]); }
    for (let v = -60; v >= -900; v -= 30) at(0, v, [1.0, 0.95, 0.8]);
    for (let u = -60; u <= 60; u += 8) at(u, -300, [0.9, 0.85, 0.7]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    runway = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    runway.frustumCulled = false; runway.renderOrder = -101;   // before the mountains: ridges in front hide it
    ctx.terrainRoot.add(runway);
  }

  // Night values, captured from each module once everything has loaded (terrain arrives late), and dawn targets.
  const N = {}, D = {
    bg: new THREE.Color(0.12, 0.13, 0.19), exp: 0.48, tint: new THREE.Color(1.3, 0.95, 0.78), haze: new THREE.Color(0.11, 0.11, 0.15), glow: new THREE.Color(0.45, 0.24, 0.13),
    dark: new THREE.Color(0.11, 0.1, 0.13), lit: new THREE.Color(0.42, 0.32, 0.28), silver: new THREE.Color(0.7, 0.42, 0.26),
    hazeCol: new THREE.Color(0.13, 0.12, 0.16), moonCol: new THREE.Color(1.0, 0.72, 0.52), moonI: 2.2,
    skyC: new THREE.Color(0.45, 0.5, 0.68), gndC: new THREE.Color(0.12, 0.1, 0.1), skyI: 1.3,
  };
  let tu, wu, hu, captured = false;
  const capture = () => {
  captured = true;
  N.bg = ctx.scene.background.clone();
  tu = T.terrain?.uniforms; wu = T.wisps?.uniforms; hu = T.haze?.uniforms;
  if (tu) { N.exp = tu.uExp.value; N.tint = tu.uTint.value.clone(); N.haze = tu.uHaze.value.clone(); N.glow = tu.uGlow.value.clone(); N.moon = tu.uMoon.value.clone(); tu.uMoon.value = tu.uMoon.value.clone(); }
  if (wu) { N.dark = wu.uDark.value.clone(); N.lit = wu.uLit.value.clone(); N.silver = wu.uSilver.value.clone(); }
  if (hu) N.hazeCol = hu.uCol.value.clone();
  if (T.moonLight) { N.moonCol = T.moonLight.color.clone(); N.moonI = T.moonLight.intensity; }
  if (T.skyLight) { N.skyC = T.skyLight.color.clone(); N.gndC = T.skyLight.groundColor.clone(); N.skyI = T.skyLight.intensity; }
  };

  let last = -1;
  const apply = (k) => {
    blendColor(ctx.scene.background, N.bg, D.bg, k);
    skyMat.uniforms.uK.value = k; dome.visible = k > 0.002;
    if (T.stars) T.stars.uniforms.uFade.value = 1 - k * 0.97;
    if (T.moon) T.moon.visible = k < 0.8;
    if (tu) { tu.uExp.value = L(N.exp, D.exp, k); if (T.villages) T.villages.opacity = 1 - 0.85 * k; blendColor(tu.uTint.value, N.tint, D.tint, k); blendColor(tu.uHaze.value, N.haze, D.haze, k); blendColor(tu.uGlow.value, N.glow, D.glow, k);
      tu.uMoon.value.copy(N.moon).lerp(SUN, k).normalize(); }
    if (wu) { blendColor(wu.uDark.value, N.dark, D.dark, k); blendColor(wu.uLit.value, N.lit, D.lit, k); blendColor(wu.uSilver.value, N.silver, D.silver, k); }
    if (hu) blendColor(hu.uCol.value, N.hazeCol, D.hazeCol, k);
    if (T.moonLight) { blendColor(T.moonLight.color, N.moonCol, D.moonCol, k); T.moonLight.intensity = L(N.moonI, D.moonI, k); }
    if (T.skyLight) { blendColor(T.skyLight.color, N.skyC, D.skyC, k); blendColor(T.skyLight.groundColor, N.gndC, D.gndC, k); T.skyLight.intensity = L(N.skyI, D.skyI, k); }
  };
  ctx.benchTargets.dawn = { object: dome, label: 'Dawn sky hidden' };

  return {
    update() {
      ctx.camera.getWorldPosition(dome.position);
      if (!captured) { if (!ctx.loaded || ctx.view === 'hold') return; capture(); }
      const tod = ctx.story?.dawn ?? ctx.tod;   // the story drives it once it exists; ?tod for review
      if (tod !== last && ctx.view !== 'hold') { last = tod; apply(tod); }
    },
  };
}
