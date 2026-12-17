// The storm for the A-10 drag (Stage A, target frame 3). ctx.storm 0..1 (the story sets ctx.story.storm; ?storm=1
// for review). Everything here fades with it:
//  - rain on the pod glass: beads that sit and wobble, runnels that streak down and aft (pod view only, 1 draw)
//  - the boom floodlight's beam made visible by the cloud, with ice crystals sparkling in it (2 draws); the moon's
//    key light becomes the floodlight (white, from under the tail), so the A-10 is lit from above like the frame
//  - lightning: every few seconds a double flicker that whites out the sky light and the cloud, and a jagged bolt
//    far off in the cloud (1 draw, only while flashing)
//  - the moon, stars and Milky Way go, the near cloud thickens.
// Cost: 4 draws at most, 0 new lights (borrows the moon and sky lights), ~0.6 ms budgeted (rain is a window-sized blend).
import * as THREE from 'three';

const POD = { x: 0, y: -1.2, z: 0, yaw: Math.PI, pitch: -0.6 };   // = pod.js V (the glass sits 0.45 m out)
const LAMP = new THREE.Vector3(0, -2.6, 0.6);                      // floodlight under the tail, just ahead of the hinge

const RAIN_FS = /* glsl */ `
uniform float uT, uK, uFlash;
varying vec2 vU;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec2 u = vU * vec2(2.0, 1.0);
  float a = 0.0, glint = 0.0;
  // beads: one per cell, some missing, a little wobble
  for (int L = 0; L < 2; L++) {
    float sc = L == 0 ? 11.0 : 19.0;
    vec2 g = u * sc, id = floor(g), f = fract(g) - 0.5;
    float r = h(id + float(L) * 7.0);
    if (r > 0.72) {
      vec2 o = vec2(h(id + 3.1), h(id + 5.7)) - 0.5;
      o.y += 0.06 * sin(uT * 2.0 + r * 30.0);
      float d = length(f - o * 0.6) / (0.13 + 0.12 * h(id + 9.3));
      float drop = smoothstep(1.0, 0.7, d);
      a += drop * 0.7; glint += smoothstep(0.3, 0.0, length(f - o * 0.6 - vec2(-0.05, 0.06)) * 7.0) * drop + 0.15 * smoothstep(0.75, 1.0, d) * drop;
    }
  }
  // runnels: thin trails sliding down and aft, each in its own column
  vec2 c = vec2(u.x * 34.0 + u.y * 4.0, u.y);
  float col = floor(c.x), fx = fract(c.x) - 0.5, rr = h(vec2(col, 1.3));
  float head = fract(-uT * (0.15 + 0.35 * rr) + rr * 9.0);
  float yy = 1.0 - u.y;
  float trail = smoothstep(0.06, 0.0, abs(fx + 0.1 * sin(yy * 20.0 + rr * 6.0))) * step(rr, 0.35)
              * smoothstep(head - 0.35, head, yy) * step(yy, head);
  a += trail * 0.45; glint += trail * 0.4;
  vec3 colr = vec3(0.6, 0.66, 0.78) * (0.18 + 1.2 * uFlash) * glint + vec3(0.02, 0.025, 0.035) * a;
  gl_FragColor = vec4(colr, clamp(a * 0.6, 0.0, 0.7) * uK);
}`;
const BEAM_VS = /* glsl */ `
varying float vZ; varying vec3 vN, vV;
void main() {
  vZ = uv.y;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const BEAM_FS = /* glsl */ `
uniform float uK;
varying float vZ; varying vec3 vN, vV;
void main() {
  float edge = pow(abs(dot(vN, vV)), 1.6);              // bright down the middle of the cone, soft at its sides
  float along = smoothstep(0.0, 0.3, 1.0 - vZ) * pow(vZ, 0.6);   // fades out near the lamp: no glare blob over the pod   // vZ: 1 at the lamp, 0 at the far end
  gl_FragColor = vec4(vec3(0.75, 0.8, 0.9) * edge * along * 0.16 * uK, 1.0);
}`;

export function create(ctx) {
  const q = new URLSearchParams(location.search);
  const fixed = q.has('storm') ? Number(q.get('storm')) || 0 : null;
  const forceFlash = q.has('flash');   // review: a strike frozen at its brightest
  const T = ctx.tint || {};

  // Rain on the glass, in the pod's own frame.
  const pod = new THREE.Group();
  pod.position.set(POD.x, POD.y, POD.z); pod.rotation.order = 'YXZ'; pod.rotation.set(POD.pitch, POD.yaw, 0);
  ctx.plane.add(pod);
  const rainU = { uT: { value: 0 }, uK: { value: 0 }, uFlash: { value: 0 } };
  const rain = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.5), new THREE.ShaderMaterial({ uniforms: rainU,
    vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: RAIN_FS, transparent: true, depthWrite: false }));
  rain.position.set(0, 0.065, -0.455); rain.renderOrder = 50;
  pod.add(rain);

  // Floodlight beam: an open cone from the lamp to below the receiver, additive.
  const beamU = { uK: { value: 0 } };
  const cone = new THREE.CylinderGeometry(0.15, 7.5, 1, 24, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2);   // lamp at z=0, out along -z
  const beam = new THREE.Mesh(cone, new THREE.ShaderMaterial({ uniforms: beamU, vertexShader: BEAM_VS, fragmentShader: BEAM_FS,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  beam.position.copy(LAMP); beam.renderOrder = 40;
  const aimAt = new THREE.Vector3(0, -16, 24);
  beam.lookAt(aimAt.clone().multiplyScalar(-1).add(LAMP).add(LAMP));   // the cone opens along -z: face away from the aim point
  beam.scale.set(1, 1, LAMP.distanceTo(aimAt) * 1.15);
  ctx.plane.add(beam);
  // Ice and rain in the beam (owner's play-test: slow points read as snow hanging round the nozzle, and as stars from
  // outside): short streaks racing aft at airspeed (~125 m/s), lit only inside the floodlight cone. One draw.
  const NI = 420, ip = new Float32Array(NI * 6), seed = new Float32Array(NI * 2), tail = new Float32Array(NI * 2);
  for (let i = 0; i < NI; i++) {
    const x = Math.random() - 0.5, y = Math.random(), z = Math.random(), sd = Math.random();
    ip.set([x, y, z, x, y, z], i * 6); seed.set([sd, sd], i * 2); tail.set([0, 1], i * 2);
  }
  const ig = new THREE.BufferGeometry(); ig.setAttribute('position', new THREE.BufferAttribute(ip, 3));
  ig.setAttribute('aS', new THREE.BufferAttribute(seed, 1)); ig.setAttribute('aT', new THREE.BufferAttribute(tail, 1));
  const iceU = { uT: { value: 0 }, uK: { value: 0 }, uA: { value: LAMP }, uB: { value: aimAt } };
  const ice = new THREE.LineSegments(ig, new THREE.ShaderMaterial({ uniforms: iceU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uT, uK; uniform vec3 uA, uB; attribute float aS, aT; varying float vA;
      void main() {
        // a box round the cone (16 m wide, 22 m tall under the lamp, 40 m long), streaming aft and wrapping
        float z = uA.z - 4.0 + mod(position.z * 40.0 + uT * (115.0 + 20.0 * aS), 40.0) - 2.6 * aT * (0.8 + 0.4 * aS);
        vec3 p = vec3(uA.x + position.x * 16.0, uA.y + 1.0 - position.y * 22.0, z);
        vec3 ax = uB - uA; float L = length(ax); ax /= L;
        float s = clamp(dot(p - uA, ax) / L, 0.0, 1.0), off = length(p - uA - ax * s * L);
        float inBeam = smoothstep(0.2 + 7.0 * s, (0.2 + 7.0 * s) * 0.5, off) * step(0.02, s);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vA = uK * inBeam * (1.0 - 0.85 * aT) * (0.6 + 0.4 * aS) * smoothstep(3.0, 9.0, -mv.z);   // none whipping past the lens
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying float vA; void main() { gl_FragColor = vec4(vec3(0.8, 0.86, 0.95) * vA * 0.9, 1.0); }` }));
  ice.frustumCulled = false; ice.renderOrder = 41;
  ctx.plane.add(ice);

  // Storm cloud all round: a dark tumbling wall at 350 m that hides the ground and lights up with each strike.
  const wallU = { uT: { value: 0 }, uK: { value: 0 }, uFlash: { value: 0 }, uBolt: { value: new THREE.Vector3(0, 0, 1) } };
  const wall = new THREE.Mesh(new THREE.SphereGeometry(350, 32, 16), new THREE.ShaderMaterial({ uniforms: wallU, side: THREE.BackSide,
    transparent: true, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT, uK, uFlash; uniform vec3 uBolt; varying vec3 vD;
      float h(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float n(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main() {
        vec3 d = normalize(vD), p = d * 3.0 + vec3(0.0, 0.0, -uT * 0.22);   // Stage B fix: the cloud streams aft past the jets (it looked parked)
        float c = n(p) * 0.5 + n(p * 2.3 + 4.0) * 0.3 + n(p * 5.1 + 9.0) * 0.2;
        float lit = 0.5 + 0.5 * d.y;                                   // a little brighter overhead
        vec3 col = mix(vec3(0.004, 0.006, 0.014), vec3(0.022, 0.03, 0.058), c * c * lit);
        float near = pow(max(dot(d, uBolt), 0.0), 3.0);                 // the strike lights its side of the cloud most
        col += vec3(0.45, 0.55, 0.85) * uFlash * (0.01 + 1.4 * pow(near, 8.0)) * (0.3 + c * c * 1.5);   // one-sided: the far side stays dark
        float g = uFlash * smoothstep(-0.1, -0.4, d.y);   // a strike shows the ground through the gaps below
        float a = uK * max(smoothstep(0.25 + 0.45 * g, 0.55 + 0.45 * g, c + 0.35 * (1.0 - abs(d.y))), smoothstep(0.0, -0.3, d.y) * (1.0 - 0.9 * g));
        gl_FragColor = vec4(col, a);
      }` }));
  wall.frustumCulled = false; wall.renderOrder = -6;
  ctx.plane.add(wall);

  // Lightning bolt: a jagged ribbon far out in the cloud, rebuilt for each strike.
  const boltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 3.4, 4.0), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const bolt = new THREE.Mesh(new THREE.BufferGeometry(), boltMat);
  bolt.frustumCulled = false; bolt.visible = false; bolt.renderOrder = 45;   // over the near cloud (it is inside the cloud, seen through it)
  ctx.plane.add(bolt);   // in the tanker's frame, like the pod seat and the camera
  const makeBolt = () => {
    const pos = []; let x = 0, y = 0; const w = 6;
    const pts = [[0, 0]];
    for (let i = 0; i < 26; i++) { x += (Math.random() - 0.5) * 70; y -= 25 + Math.random() * 30; pts.push([x, y]); }
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = [pts[i], pts[i + 1]], ww = w * (1 - i / pts.length) + 1.5;
      pos.push(a[0] - ww, a[1], 0, a[0] + ww, a[1], 0, b[0] + ww, b[1], 0, a[0] - ww, a[1], 0, b[0] + ww, b[1], 0, b[0] - ww, b[1], 0);
    }
    bolt.geometry.dispose(); bolt.geometry = new THREE.BufferGeometry(); bolt.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const side = forceFlash ? 1 : Math.random() < 0.5 ? -1 : 1;   // review: frame 3 has it on the left                    // aft and to one side, low: in the pod's view
    bolt.userData.dir = ctx.boltDir ? new THREE.Vector3(...ctx.boltDir).normalize() : new THREE.Vector3(side * (0.25 + Math.random() * 0.3), -0.2 - Math.random() * 0.1, 1).normalize();   // a shot may place it (seat.bolt)
  };

  let base = null, nextStrike = 3, flash = 0, strikeT = -1;
  const lampDir = new THREE.Vector3(0, 1, -0.35).normalize(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), white = new THREE.Color(0.92, 0.95, 1.0);
  ctx.storm = 0;
  return {
    update(dt, t) {
      const k = fixed ?? ctx.story?.storm ?? 0;
      const fl = fixed !== null ? 1 : ctx.story?.flood ?? 1;   // Stage B: the floodlight is its own switch (beat 5's tap)
      ctx.storm = k;
      if (ctx.story?.strike) { ctx.story.strike = false; nextStrike = 0; }   // the story calls a strike (reveal, cold open)
      const on = k > 0.002;
      rain.visible = on && ctx.view === 'pod'; ice.visible = on && fl > 0.01; beam.visible = ice.visible && ctx.view !== 'pod';   // Stage B fix: from the pod, next to the lamp, the cone's sides read as two white lines
      if (!on && !base) return;
      if (!base && T.moonLight) base = { col: T.moonLight.color.clone(), I: T.moonLight.intensity, skyI: T.skyLight?.intensity ?? 0, bg: ctx.scene.background.clone(), cloud: ctx.weather?.cloud ?? 0.3,
        wisp: T.wisps ? ['uDark', 'uLit', 'uSilver'].map((n) => T.wisps.uniforms[n].value.clone()) : null };
      // lightning: a strike every 4-9 s, two quick flickers then a fading afterglow
      nextStrike -= dt;
      if (on && nextStrike <= 0) { nextStrike = 4 + Math.random() * 5; strikeT = 0; makeBolt(); ctx.strike = (ctx.strike || 0) + 1; }   // sound.js: thunder
      if (strikeT >= 0) {
        strikeT += dt;
        flash = strikeT < 0.07 ? 1 : strikeT < 0.13 ? 0.15 : strikeT < 0.2 ? 0.85 : Math.max(0, 0.6 * (1 - (strikeT - 0.2) / 0.35));
        if (strikeT > 0.6) { strikeT = -1; flash = 0; }
      }
      if (forceFlash) { if (!bolt.userData.dir) makeBolt(); flash = 1; }
      flash *= k;
      bolt.visible = flash > 0.3;
      if (bolt.visible) { bolt.position.copy(ctx.camera.position).addScaledVector(bolt.userData.dir, 300); bolt.scale.setScalar(0.11); bolt.lookAt(ctx.camera.getWorldPosition(tmp2)); boltMat.opacity = flash; }
      wall.visible = on; wall.position.copy(ctx.camera.position);
      if (ctx.terrainRoot) ctx.terrainRoot.visible = k < 0.97 || flash > 0.05;   // deep in the storm the wall hides the ground, except when a strike lights it
      ctx.terrainLift = 2200 * THREE.MathUtils.smoothstep(k, 0.9, 0.99);   // the ridges are right there below (the wall hides the ground as it rises)
      if (ctx.tint?.terrain) ctx.tint.terrain.uniforms.uFlash.value = flash * (ctx.flashK ?? 1);
      wallU.uT.value = t; wallU.uK.value = k; wallU.uFlash.value = flash * (0.5 + 0.5 * (ctx.flashK ?? 1)); if (bolt.userData.dir) wallU.uBolt.value.copy(bolt.userData.dir);
      rainU.uT.value = t; rainU.uK.value = k; rainU.uFlash.value = flash;
      beamU.uK.value = k * fl * (1 + flash * 0.5); iceU.uT.value = t; iceU.uK.value = k * fl;
      // The moon key light becomes the floodlight; the sky light carries the lightning.
      if (T.moonLight && base) {
        T.moonLight.color.copy(base.col).lerp(white, k);
        T.moonLight.intensity = base.I + (1.7 * (ctx.nightKey || 1) * (0.1 + 0.9 * fl) - base.I) * k;
        tmp.copy(T.moonLight.target.position).addScaledVector(lampDir, 80);
        if (k > 0.5) T.moonLight.position.copy(tmp);
      }
      if (T.skyLight && base) T.skyLight.intensity = base.skyI * (1 - 0.6 * k) + 1.5 * flash * (ctx.flashK ?? 1);   // seat.flashK: the outside cut keeps more contrast
      if (base) ctx.scene.background.copy(base.bg).multiplyScalar(1 - 0.7 * k).addScalar(0.03 * flash);
      (ctx.starFade ||= {}).storm = Math.max(0, 1 - 3 * k);   // gone early in the cloud (night-sky.js; dawn no longer overrides it)
      if (T.moon) T.moon.visible = k < 0.15;
      if (base?.wisp) ['uDark', 'uLit', 'uSilver'].forEach((n, i) => T.wisps.uniforms[n].value.copy(base.wisp[i]).multiplyScalar(1 - 0.8 * k + 0.5 * flash));
      if (ctx.weather && base) ctx.weather.cloud = base.cloud + (0.95 - base.cloud) * k;
      if (!on) base = null;
    },
  };
}
