// Jet paint (markings, wear and battle damage) for the three Meshy jets, all inside each jet's own material:
// no extra meshes, so 0 extra draw calls. The jets keep Meshy's colour and normal maps; on top, in the shader:
//  - weathering: panel lines with rivets (also as a slight groove in the lighting), grime blotches, streaks along
//    the airflow, worn leading edges; one shared 512² map from jet-paint.js projected in metres.
//  - markings: tail codes, serials, star-and-bar, USAF, stencils, rescue arrows, formation ("slime") lights that
//    glow: each a box projected onto the skin, drawn from one atlas canvas per jet (jet-marks.js says where).
//  - bounce light: moonlit snow below lights the undersides a little (no extra light: added in the paint).
//  - the A-10's left wing: holes you can see into (the biggest go right through), torn bare-metal lips, scorch,
//    a wet fuel stain streaking aft. The fuel mist itself is leak.js.
// Finds the jets by mesh name ('a10', 'f15e', 'kc135': jet-load.js) once they have loaded; skins each once.
// Also exports skinJet() for tools/jets.html (the jet studio review page). ?skin=0 turns it all off.
import * as THREE from 'three';
import { weatherTexture, buildAtlas } from './jet-paint.js';
import { MARKS } from './jet-marks.js';

let weather = null;
const DIRS = { '+x': [[1, 0, 0], [0, 1, 0]], '-x': [[-1, 0, 0], [0, 1, 0]], '+y': [[0, 1, 0], [0, 0, -1]], '-y': [[0, -1, 0], [0, 0, -1]] };

const VERT_HEAD = 'uniform mat4 uJetM;\nvarying vec3 vJet;\nvarying vec3 vJetN;\n';
const VERT_BODY = `#include <begin_vertex>
  vJet = (uJetM * vec4(transformed, 1.0)).xyz;
  vJetN = normalize(mat3(uJetM) * objectNormal);`;

const FRAG_HEAD = `uniform sampler2D uWeather; uniform sampler2D uAtlas; uniform vec4 uW; uniform float uTile; uniform float uGlow; uniform vec3 uBounce;
uniform vec3 uSkyHi, uSkyLo, uMoonW; uniform float uSheen, uAlb;   // Stage A: sky sheen + moon glint (target frame 2)
uniform vec4 uDB[NDEC]; uniform highp sampler2D uDD;   // per marking: bounding sphere here, the rest in uDD (4 texels)
#ifdef NHOLE
uniform vec3 uHoles[NHOLE]; uniform vec4 uWing;
#endif
uniform vec4 uDet;   // Stage A close-up detail strengths: soot, heat tint, oil, seam grime
#ifdef NSOOT
uniform vec4 uSoot[NSOOT]; uniform float uSootL[NSOOT];   // exhaust / gun soot sources (right side, mirrored), plume length
#endif
varying vec3 vJet; varying vec3 vJetN;
vec3 jetBump(vec3 sp, vec3 n, vec2 dH, float fd) {
  vec3 sx = dFdx(sp), sy = dFdy(sp), r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1) * fd;
  return normalize(abs(det) * n - sign(det) * (dH.x * r1 + dH.y * r2));
}
`;

// Sky sheen: the paint reflects a two-tone sky (moonlit above, dark ground below) and a hard moon glint, weighted by
// Fresnel and gloss. No env map, no light: a few ALU per pixel. dawn.js warms uSkyHi/uMoonW's colour via uniforms.
const SHEEN = `{
  vec3 vN = normalize(normal), vV = normalize(vViewPosition);
  vec3 rw = (vec4(reflect(-vV, vN), 0.0) * viewMatrix).xyz;
  float fr = 0.05 + 0.95 * pow(1.0 - clamp(dot(vN, vV), 0.0, 1.0), 4.0);
  float gloss = 1.0 - roughnessFactor;
  vec3 sky = mix(uSkyLo, uSkyHi, smoothstep(-0.25, 0.45, rw.y));
  float glint = pow(max(dot(normalize(rw), uMoonW), 0.0), 60.0 + 400.0 * gloss);
  totalEmissiveRadiance += uSheen * (sky * fr * (0.35 + gloss) + vec3(1.0, 0.96, 0.9) * glint * gloss * 2.5);
}`;
const FRAG_PAINT = `#include <map_fragment>
  diffuseColor.rgb *= uAlb;
  vec3 jN = normalize(vJetN), aN = abs(jN);
  vec2 wuv = aN.y > max(aN.x, aN.z) ? vJet.xz : (aN.x > aN.z ? vJet.yz : vJet.xy);
  vec4 wt = texture2D(uWeather, wuv / uTile);
  float big = texture2D(uWeather, wuv / (uTile * 5.3) + 0.37).g;
  vec3 col = diffuseColor.rgb;
  float sideOrTop = 1.0 - smoothstep(0.6, 0.85, aN.z);
  col *= 1.0 - uW.x * wt.r;
  col *= 1.0 - uW.y * wt.g * (0.4 + big);
  col *= 1.0 - uW.z * wt.b * (0.35 + 0.8 * big) * sideOrTop;
  float edge = smoothstep(0.5, 0.95, -jN.z) * uW.w * (1.0 - wt.g);
  col = mix(col, col * 1.3 + 0.025, edge);
  float jRough = 0.16 * wt.g * big + 0.08 * wt.b - 0.15 * edge, jMetal = 0.3 * edge, jH = 0.0;
  vec3 jGlow = vec3(0.0);
  vec3 dpx = dFdx(vJet), dpy = dFdy(vJet);
  for (int i = 0; i < NDEC; i++) {
    vec3 p = vJet - uDB[i].xyz;
    if (dot(p, p) > uDB[i].w) continue;   // cheap reject: most markings are nowhere near this pixel
    vec4 dU = texelFetch(uDD, ivec2(i * 4, 0), 0), dV = texelFetch(uDD, ivec2(i * 4 + 1, 0), 0), dN = texelFetch(uDD, ivec2(i * 4 + 2, 0), 0);
    float s = dot(p, dU.xyz), t = dot(p, dV.xyz), d = dot(p, dN.xyz);
    if (abs(s) < 1.0 && abs(t) < 1.0 && abs(d) < 1.0 && dot(jN, normalize(dN.xyz)) > 0.2) {
      vec4 r = vec4(dU.w, dV.w, abs(dN.w), texelFetch(uDD, ivec2(i * 4 + 3, 0), 0).x);
      vec2 k = 0.5 * r.zw;
      vec4 m = textureGrad(uAtlas, r.xy + (vec2(s, t) * 0.5 + 0.5) * r.zw,
        vec2(dot(dpx, dU.xyz), dot(dpx, dV.xyz)) * k, vec2(dot(dpy, dU.xyz), dot(dpy, dV.xyz)) * k);
      if (dN.w < 0.0) { jGlow += m.rgb * m.a * uGlow; col = mix(col, m.rgb * 0.35, m.a * 0.6); }
      else {
        float a = m.a * (1.0 - smoothstep(0.55, 0.95, wt.g * big * 1.6));   // paint chipped where it's grimiest
        col = mix(col, m.rgb, a); jRough -= 0.08 * a;
      }
    }
  }
  // Stage A close-up detail (still 0 extra draws, 2 more texture reads): dirt packed into the panel seams (a blurred
  // read of the same map, the seams also cut as grooves into the lighting), oil streaks running aft on the undersides,
  // exhaust soot plumes trailing behind each engine (and the A-10's gun gas on its nose), heat-tinted metal round
  // the nozzles. Soot and oil go over the markings, as on the real jets.
  float seam = texture2D(uWeather, wuv / uTile, 2.6).r;
  col *= 1.0 - uDet.w * seam * (0.45 + 0.8 * big);
  float oil = texture2D(uWeather, vec2(wuv.x * 2.3, wuv.y * 0.3) / uTile + 0.53).b;
  oil = smoothstep(0.32, 0.7, oil) * smoothstep(0.15, -0.55, jN.y) * smoothstep(0.25, 0.75, big + 0.15 * wt.g) * uDet.z;
  col = mix(col, col * 0.3 + vec3(0.018, 0.014, 0.008), oil); jRough -= 0.4 * oil;
#ifdef NSOOT
  {
    vec3 p = vec3(abs(vJet.x), vJet.y, vJet.z);
    float soot = 0.0, heat = 0.0;
    for (int i = 0; i < NSOOT; i++) {
      vec4 q = uSoot[i]; float al = p.z - q.z, r = length(p.xy - q.xy), R = q.w * (1.1 + max(al, 0.0) * 0.3);
      soot = max(soot, smoothstep(-0.35, 0.3, al) * (1.0 - smoothstep(0.5 * R, 1.15 * R, r)) * (1.0 - smoothstep(0.3 * uSootL[i], uSootL[i], al)));
      heat = max(heat, smoothstep(-1.6, -0.3, al) * (1.0 - smoothstep(-0.05, 0.2, al)) * (1.0 - smoothstep(0.85 * q.w, 1.4 * q.w, r)));
    }
    soot = clamp(soot * uDet.x * (0.5 + 0.6 * wt.b + 0.35 * wt.g), 0.0, 0.93);
    col = mix(col, vec3(0.02, 0.018, 0.016), soot); jRough += 0.3 * soot;
    heat *= uDet.y;
    col = mix(col, mix(vec3(0.17, 0.12, 0.08), vec3(0.09, 0.1, 0.15), 0.5 + 0.5 * sin(p.z * 8.0)), heat);
    jMetal = mix(jMetal, 0.8, heat); jRough -= 0.2 * heat;
  }
#endif
#ifdef NHOLE
  if (vJet.x > uWing.x && vJet.x < uWing.y && vJet.y > uWing.z && vJet.y < uWing.w && aN.y > 0.4) {
    float under = step(jN.y, 0.0), dmin = 9.0, rmax = 0.0, scorch = 0.0, stain = 0.0;
    for (int i = 0; i < NHOLE; i++) {
      vec2 q = vJet.xz - uHoles[i].xy;
      float r = uHoles[i].z * (1.0 + 0.4 * under), a = atan(q.y, q.x);
      float jag = 1.0 + 0.1 * sin(a * 5.0 + uHoles[i].x * 13.0) + 0.07 * sin(a * 13.0 + uHoles[i].y * 7.0) + 0.05 * sin(a * 29.0);
      float d = length(q) / (r * jag);
      if (d < dmin) { dmin = d; rmax = uHoles[i].z; }
      scorch = max(scorch, 1.0 - smoothstep(0.5, 2.6 + 1.2 * wt.g, length(q) / r));
      float along = q.y / r, across = abs(q.x) / r;
      stain = max(stain, smoothstep(-0.2, 0.6, along) * (1.0 - smoothstep(0.45, 1.1, across - along * 0.07)) * (1.0 - smoothstep(2.0, 10.0, along)));
    }
    if (dmin < 0.36 && rmax > 0.15) discard;   // straight through: you see the ground under it
    col = mix(col, col * 0.18 + vec3(0.012, 0.011, 0.01), scorch * 0.85);
    col = mix(col, col * 0.3, stain * 0.85); jRough -= stain * 0.5;   // wet fuel, shiny
    float lip = smoothstep(0.55, 0.6, dmin) * (1.0 - smoothstep(0.66, 0.8 + 0.25 * wt.g, dmin)) * smoothstep(0.25, 0.6, wt.g + wt.r);
    if (dmin < 0.6) { col = vec3(0.012) + vec3(0.03) * step(0.6, fract(vJet.x * 2.6)); jRough = 0.5; }   // inside: ribs in the dark
    col = mix(col, vec3(0.3, 0.31, 0.33) * (0.5 + 0.8 * wt.g), lip); jMetal = mix(jMetal, 1.0, lip); jRough -= 0.4 * lip;
    jH += lip * 0.8 - scorch * 0.1;
  }
#endif
  diffuseColor.rgb = col;`;

// Skins one loaded jet mesh. opts: { damage (A-10 holes on), glow (formation light strength) }.
export function skinJet(mesh, name, opts = {}) {
  const spec = MARKS[name];
  if (!spec || mesh.userData.skinned) return;
  mesh.userData.skinned = true;
  weather ||= weatherTexture();
  const marks = spec.marks();
  const { canvas, rects } = buildAtlas(marks);
  const atlas = new THREE.CanvasTexture(canvas);
  atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 4;
  const DB = [], DD = new Float32Array(marks.length * 16);
  marks.forEach((m, i) => {
    const [n, up] = DIRS[m.dir], N = new THREE.Vector3(...n), F = N.clone().negate(), depth = m.depth || 0.5;
    let U = new THREE.Vector3().crossVectors(F, new THREE.Vector3(...up)).normalize(), V = new THREE.Vector3().crossVectors(U, F);
    if (m.rot) { const a = THREE.MathUtils.degToRad(m.rot), c = Math.cos(a), s = Math.sin(a), U0 = U.clone();
      U = U0.clone().multiplyScalar(c).addScaledVector(V, s); V = V.clone().multiplyScalar(c).addScaledVector(U0, -s); }
    const r = rects[i] || [0, 0, 0, 0], v0 = 1 - r[1] - r[3];   // canvas rows go down, texture v goes up
    DB.push(new THREE.Vector4(...m.at, (m.w * m.w + m.h * m.h) / 4 + depth * depth));
    DD.set([...U.multiplyScalar(2 / m.w).toArray(), r[0], ...V.multiplyScalar(2 / m.h).toArray(), v0,
      ...N.multiplyScalar(1 / depth).toArray(), m.glow ? -r[2] : r[2], r[3], 0, 0, 0], i * 16);
  });
  const dd = new THREE.DataTexture(DD, marks.length * 4, 1, THREE.RGBAFormat, THREE.FloatType);
  dd.needsUpdate = true;
  const holes = opts.damage && spec.holes;
  mesh.updateMatrix();
  const u = {
    uJetM: { value: mesh.matrix.clone() }, uWeather: { value: weather }, uAtlas: { value: atlas },
    uW: { value: new THREE.Vector4(spec.weather.panel, spec.weather.grime, spec.weather.streak, spec.weather.edge) },
    uTile: { value: 4.5 }, uBounce: { value: new THREE.Color(opts.bounce ?? 0x4c586f) }, uGlow: { value: opts.glow ?? 0.4 },
    uDB: { value: DB }, uDD: { value: dd },
    uSkyHi: { value: new THREE.Color(0.05, 0.065, 0.11) }, uSkyLo: { value: new THREE.Color(0.012, 0.014, 0.022) },
    uMoonW: { value: new THREE.Vector3(-0.3, 0.2, 0.93).normalize() }, uSheen: { value: opts.sheen ?? 1 }, uAlb: { value: spec.look.albedo ?? 1 },
    uHoles: { value: holes ? holes.map((h) => new THREE.Vector3(...h)) : [] },
    uWing: { value: holes ? new THREE.Vector4(spec.wing.x[0], spec.wing.x[1], spec.wing.y[0], spec.wing.y[1]) : new THREE.Vector4() },
  };
  const m = mesh.material;
  // Meshy's metal/rough maps read as chrome under the moon: the paint's own values (plus the wear above) instead.
  m.roughnessMap = null; m.metalnessMap = null;
  m.roughness = spec.look.roughness; m.metalness = spec.look.metalness;
  const soot = spec.soot || [];
  u.uDet = { value: new THREE.Vector4(...(spec.detail || [0, 0, 0, 0])) };
  u.uSoot = { value: soot.map((v) => new THREE.Vector4(v[0], v[1], v[2], v[3])) };
  u.uSootL = { value: soot.map((v) => v[4]) };
  m.defines = { ...(m.defines || {}), NDEC: marks.length, ...(holes ? { NHOLE: holes.length } : {}), ...(soot.length ? { NSOOT: soot.length } : {}) };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <begin_vertex>', VERT_BODY);
    sh.fragmentShader = FRAG_HEAD + sh.fragmentShader
      .replace('#include <map_fragment>', FRAG_PAINT)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = clamp(roughnessFactor + jRough, 0.12, 1.0);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor = clamp(metalnessFactor + jMetal, 0.0, 1.0);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = jetBump(-vViewPosition, normal, vec2(dFdx(jH), dFdy(jH)) * 0.6, faceDirection);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += jGlow + diffuseColor.rgb * uBounce * smoothstep(-0.1, -0.9, jN.y);\n' + SHEEN);
  };
  m.customProgramCacheKey = () => 'jetskin-' + name + (holes ? '-dmg' : '');
  m.needsUpdate = true;
  mesh.userData.skin = u;
}

export function create(ctx) {
  if (new URLSearchParams(location.search).get('skin') === '0') return {};
  const scan = () => ctx.scene.traverse((o) => {
    if (o.isMesh && MARKS[o.name]) skinJet(o, o.name, { damage: o.name === 'a10', glow: o.name === 'f15e' ? 1.4 : 0.4 });   // the Strike Eagle's green formation strips read (frame 2)
  });
  let seen = -1;
  const watch = () => {   // jets may arrive later (the story can load more): re-scan when the loading list grows
    const L = ctx.loading || [];
    if (L.length !== seen) { seen = L.length; Promise.all(L).then(scan, () => {}); }
  };
  watch();
  return { update: watch };
}
