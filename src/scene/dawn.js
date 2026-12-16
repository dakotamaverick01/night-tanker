// Time of day (Claude, Stage 2 step 2 draft): night -> dawn for beat 6, plus the far runway at the end.
// ctx.tod: 0 = full night (Stage 1 look, unchanged), 1 = civil dawn just before sunrise. ?tod=0..1 for review;
// the director (step 3) will animate it. Every module keeps its own night look; they share their materials and
// lights in ctx.tint and this file blends them towards dawn. Adds a sky dome (1 draw: a gradient, a warm band
// where the sun is coming, the moon side still blue) and the runway (1 draw: Bagram's edge, approach and threshold
// lights ~47 km ahead, drawn with the mountains so ridges hide it). Cost: 2 draws, ~0.1 ms, 0 lights.
import * as THREE from 'three';

const SUN = new THREE.Vector3(0.55, 0.05, 0.83).normalize();   // aft and to starboard: in the pod's view

const SKY_VS = /* glsl */ `
varying vec3 vDir;
void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SKY_FS = /* glsl */ `
uniform vec3 uSun, uZen, uHor, uGlow;
uniform float uK;
varying vec3 vDir;
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return n2(p) * 0.5 + n2(p * 2.1) * 0.27 + n2(p * 4.3) * 0.15 + n2(p * 8.7) * 0.08; }
void main() {
  vec3 d = normalize(vDir);
  float up = clamp(d.y, -0.1, 1.0), cs = dot(d, uSun);
  float toSun = max(0.0, dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(uSun.x, 0.0, uSun.z))));
  vec3 c = mix(uHor * (0.25 + 1.4 * pow(toSun, 14.0)), uZen, pow(smoothstep(-0.05, 0.5, up), 0.55));
  c += uGlow * (exp(-max(up, 0.0) * 20.0) * pow(toSun, 10.0) + 0.45 * pow(max(cs, 0.0), 40.0));
  // Stage A (target frame 4): the sun breaking over the peaks, a storm deck overhead lit gold from below on the
  // sun side, and light shafts fanning out of the sun under the deck.
  c += vec3(1.0, 0.8, 0.5) * (pow(max(cs, 0.0), 5000.0) * 10.0 + pow(max(cs, 0.0), 600.0) * 0.6);
  vec2 p = d.xz / (d.y + 0.12) * 1.3;
  float cl = fbm(p + vec2(3.1, 1.7)), cover = smoothstep(0.3, 0.52, cl) * smoothstep(0.0, 0.09, d.y);
  float rim = smoothstep(0.26, 0.38, cl) * (1.0 - smoothstep(0.38, 0.6, cl)) * smoothstep(0.0, 0.09, d.y);
  vec3 cloudCol = mix(vec3(0.02, 0.024, 0.036), vec3(0.1, 0.065, 0.045), pow(max(cs, 0.0), 12.0));
  c = mix(c, cloudCol, cover * 0.96) + uGlow * rim * pow(max(cs, 0.0), 5.0) * 2.2;
  vec3 side = normalize(cross(uSun, vec3(0.0, 1.0, 0.0)));
  float ang = atan(dot(d, side), d.y - uSun.y);
  float shafts = pow(n2(vec2(ang * 9.0, 0.5)), 3.0) * exp(-acos(clamp(cs, -1.0, 1.0)) * 3.5) * step(uSun.y, d.y) * (1.0 - cover);
  c += uGlow * shafts * 2.4;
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
    uniforms: { uSun: { value: SUN }, uK: { value: 0 }, uZen: { value: new THREE.Color(0.03, 0.055, 0.12) },
      uHor: { value: new THREE.Color(0.2, 0.16, 0.15) }, uGlow: { value: new THREE.Color(0.62, 0.3, 0.1) } },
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
      transparent: true, depthWrite: false, fog: false }));   // Mac run: additive, its ~200 lights piled into one glaring blob dead ahead of the cockpit
    runway.frustumCulled = false; runway.renderOrder = -101; runway.visible = false;   // only on the way home at dawn (update)   // before the mountains: ridges in front hide it
    ctx.terrainRoot.add(runway);
  }

  // Night values, captured from each module once everything has loaded (terrain arrives late), and dawn targets.
  const N = {}, D = {
    bg: new THREE.Color(0.05, 0.06, 0.1), exp: 0.5, tint: new THREE.Color(1, 1, 1), haze: new THREE.Color(0.025, 0.035, 0.07), glow: new THREE.Color(0.3, 0.15, 0.06),
    dark: new THREE.Color(0.11, 0.1, 0.13), lit: new THREE.Color(0.42, 0.32, 0.28), silver: new THREE.Color(0.7, 0.42, 0.26),
    hazeCol: new THREE.Color(0.13, 0.12, 0.16), moonCol: new THREE.Color(1.0, 0.66, 0.36), moonI: 3.4,
    skyC: new THREE.Color(0.3, 0.36, 0.55), sheen: new THREE.Color(0.3, 0.2, 0.12), gndC: new THREE.Color(0.06, 0.06, 0.08), skyI: 0.9,
  };
  let tu, wu, hu, skins = [], captured = false;
  const capture = () => {
  captured = true;
  N.bg = ctx.scene.background.clone();
  tu = T.terrain?.uniforms; wu = T.wisps?.uniforms; hu = T.haze?.uniforms;
  if (tu) { N.exp = tu.uExp.value; N.tint = tu.uTint.value.clone(); N.haze = tu.uHaze.value.clone(); N.glow = tu.uGlow.value.clone(); N.moon = tu.uMoon.value.clone(); tu.uMoon.value = tu.uMoon.value.clone(); }
  if (wu) { N.dark = wu.uDark.value.clone(); N.lit = wu.uLit.value.clone(); N.silver = wu.uSilver.value.clone(); }
  if (hu) N.hazeCol = hu.uCol.value.clone();
  if (T.moonLight) { N.moonCol = T.moonLight.color.clone(); N.moonI = T.moonLight.intensity; N.moonPos = T.moonLight.position.clone(); }
  skins = []; ctx.scene.traverse((o) => { if (o.userData.skin) skins.push(o.userData.skin); });   // jet paint sheen (jet-skin.js)
  if (skins[0]) { N.skyHi = skins[0].uSkyHi.value.clone(); N.sheenW = skins[0].uMoonW.value.clone(); }
  if (T.skyLight) { N.skyC = T.skyLight.color.clone(); N.gndC = T.skyLight.groundColor.clone(); N.skyI = T.skyLight.intensity; }
  };

  let last = -1, gen = -1;
  const lp = new THREE.Vector3(), SUN0 = SUN.clone(), sunWas = new THREE.Vector3();
  const apply = (k) => {
    blendColor(ctx.scene.background, N.bg, D.bg, k);
    skyMat.uniforms.uK.value = k; dome.visible = k > 0.002;
    const fu = ctx.post?.uniforms;   // Stage A: dawn grade: deeper blacks and more contrast against the bright sky
    if (fu && ctx.post.spec) { fu.uLift.value = L(ctx.post.spec.lift, -0.035, k); fu.uContrast.value = L(ctx.post.spec.contrast, 1.32, k); }
    (ctx.starFade ||= {}).dawn = 1 - k * 0.97;   // night-sky.js multiplies this with the storm's
    if (T.moon) T.moon.visible = k < 0.8;
    if (tu) { tu.uExp.value = L(N.exp, D.exp, k); if (T.villages) T.villages.opacity = 1 - 0.85 * k; blendColor(tu.uTint.value, N.tint, D.tint, k); blendColor(tu.uHaze.value, N.haze, D.haze, k); blendColor(tu.uGlow.value, N.glow, D.glow, k);
      tu.uMoon.value.copy(N.moon).lerp(SUN, k).normalize(); if (tu.uDawn) tu.uDawn.value = k; }
    if (wu) { blendColor(wu.uDark.value, N.dark, D.dark, k); blendColor(wu.uLit.value, N.lit, D.lit, k); blendColor(wu.uSilver.value, N.silver, D.silver, k); }
    if (hu) blendColor(hu.uCol.value, N.hazeCol, D.hazeCol, k);
    if (T.moonLight) { blendColor(T.moonLight.color, N.moonCol, D.moonCol, k); T.moonLight.intensity = L(N.moonI * (ctx.nightKey || 1), ctx.keyI || D.moonI, k);   // round 3: a shot may lift the night key (seat.nightKey)
      // Stage A: at dawn the key light swings round to the sun, so the jets get a warm rim from behind
      const tg = T.moonLight.target.position; lp.copy(N.moonPos).sub(tg).normalize().lerp(ctx.keyDir || SUN, k).normalize();   // a shot may set its own key (seat.key)
      T.moonLight.position.copy(tg).addScaledVector(lp, 80); }
    for (const u of skins) {   // Stage A (frame 4): the paint picks up the gold sky, rims and glints toward the sun
      blendColor(u.uSkyHi.value, N.skyHi, D.sheen, k); u.uMoonW.value.copy(N.sheenW).lerp(SUN, k).normalize(); }
    if (T.skyLight) { blendColor(T.skyLight.color, N.skyC, D.skyC, k); blendColor(T.skyLight.groundColor, N.gndC, D.gndC, k); T.skyLight.intensity = L(N.skyI, ctx.skyI || D.skyI, k); }
  };
  ctx.benchTargets.dawn = { object: dome, label: 'Dawn sky hidden' };

  return {
    update() {
      ctx.camera.getWorldPosition(dome.position);
      if (!captured) { if (!ctx.loaded || ctx.view === 'hold') return; capture(); }
      const tod = ctx.story?.dawn ?? ctx.tod;   // the story drives it once it exists; ?tod for review
      if (runway) runway.visible = (tod ?? 0) > 0.6;
      SUN.copy(ctx.sunDir || SUN0).normalize();   // Stage A: a shot may place the sun (main.js seat.sun)
      if (!SUN.equals(sunWas) || gen !== ctx.lookGen) { sunWas.copy(SUN); gen = ctx.lookGen; last = -1; }
      if (tod !== last && ctx.view !== 'hold') { last = tod; apply(tod); }
    },
  };
}
