// Fuel leak (NEON-001): a fine pale mist streaming aft from the hole in the A-10's left wing.
// 2,000 particles in one THREE.Points draw, soft round sprite made in code, lit by nothing (a pale moonlit tint).
// Emitted at ctx.receiver.leakPoint (receiver.js) in world space, so the trail stays behind as the jet moves.
// Air goes past the jets towards +Z: particles stream back and slightly down, spread, grow and fade.
// Sources (jet-skin.js paints the matching holes): the big hole on top, a second hole, and the wing's underside,
// where most of the fuel pours out. Only while the A-10 is the receiver (the story swaps jets: ctx.receiver.name);
// the leak point is read every frame, since the story can swap ctx.receiver's fields.
import * as THREE from 'three';

const N = 2000, LIFE = 1.7, RATE = N / LIFE, STREAM = 0.4;   // STREAM: share of particles in the silver stream

function sprite() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, '#fff'); gr.addColorStop(0.35, '#8a8a8a'); gr.addColorStop(1, '#000');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function create(ctx) {
  const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), age = new Float32Array(N).fill(1), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) seed[i] = Math.random();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aAge', new THREE.BufferAttribute(age, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: sprite() }, uScale: { value: 400 }, uColor: { value: new THREE.Color(0.62, 0.68, 0.78) }, uAlpha: { value: 0.15 }, uDay: { value: 0 } },
    vertexShader: `#define STREAM ${STREAM.toFixed(2)}
      attribute float aAge; attribute float aSeed; uniform float uScale; varying float vA, vJ;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        bool jet = aSeed < STREAM;   // round 3: the silver stream (a tight, bright rope of fuel), the rest is mist
        float s = jet ? mix(0.1, 0.34, aAge) : mix(0.12, 1.5, sqrt(aAge)) * (0.6 + 0.8 * aSeed);
        gl_PointSize = aAge >= 1.0 ? 0.0 : min(s * uScale / -mv.z, 256.0);
        vA = (1.0 - aAge) * (1.0 - aAge) * smoothstep(0.0, 0.04, aAge);
        vJ = jet ? 1.0 : 0.0;
        if (jet) vA = (1.0 - aAge) * smoothstep(0.0, 0.02, aAge) * 5.0;
      }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 uColor; uniform float uAlpha, uDay; varying float vA, vJ;
      void main() { float m = texture2D(map, gl_PointCoord).r;   // Mac run: by day the silver rope glowed like a lit box; it's just fuel in daylight
        gl_FragColor = vec4(mix(uColor, vec3(1.25, 1.3, 1.4) * (1.0 - 0.45 * uDay), vJ), min(1.0, m * vA * uAlpha * (1.0 - 0.5 * uDay)) * (1.0 + vJ * m * (1.0 - uDay))); }`,
    transparent: true, depthWrite: false, blending: THREE.NormalBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  ctx.scene.add(points);
  ctx.benchTargets.leak = { object: points, label: 'Leak hidden' };

  // Offsets from the leak point in the A-10's own frame (metres): [x, y, z, share of the particles].
  const SRC = [[0, 0, 0, 0.45], [0.75, 0, 0.6, 0.2], [0.1, -0.45, 0.25, 0.35]];
  const here = SRC.map(() => new THREE.Vector3()), prev = SRC.map(() => new THREE.Vector3()), size = new THREE.Vector2();
  let next = 0, owed = 0, first = true, offFor = 0;
  return {
    update(dt) {
      mat.uniforms.uDay.value = THREE.MathUtils.smoothstep(ctx.story?.dawn ?? ctx.tod ?? 0, 0.3, 0.8);
      const src = ctx.receiver?.leakPoint;
      const on = !!src && (ctx.receiver.name === undefined || ctx.receiver.name === 'a10') && ctx.jets?.a10?.visible !== false;
      offFor = on ? 0 : offFor + dt;
      points.visible = offFor < LIFE;   // let the last of it blow away, then stop drawing
      if (!points.visible) return;
      if (!src) return;
      src.updateWorldMatrix(true, false);
      SRC.forEach((o, j) => here[j].set(o[0], o[1], o[2]).applyMatrix4(src.matrixWorld));
      if (first) { SRC.forEach((o, j) => prev[j].copy(here[j])); first = false; }
      ctx.renderer.getDrawingBufferSize(size);
      mat.uniforms.uScale.value = size.y / (2 * Math.tan(THREE.MathUtils.degToRad(ctx.camera.fov) / 2));
      for (let i = 0; i < N; i++) {   // move and age the live ones; the air slowly stirs them
        if (age[i] >= 1) continue;
        const k = i * 3;
        const st = seed[i] < STREAM ? 0.15 : 1;
        vel[k] += (Math.random() - 0.5) * 6 * dt * st; vel[k + 1] += ((Math.random() - 0.5) * 5 * st - 0.8) * dt;
        pos[k] += vel[k] * dt; pos[k + 1] += vel[k + 1] * dt; pos[k + 2] += vel[k + 2] * dt;
        age[i] = Math.min(1, age[i] + dt / LIFE);
      }
      owed = on ? owed + RATE * dt : 0;
      for (; owed >= 1; owed--) {   // new particles along the path the hole moved this frame, spread in time
        const i = next, k = i * 3, f = Math.random(), lag = Math.random() * dt;
        const r = Math.random(), j = r < SRC[0][3] ? 0 : r < SRC[0][3] + SRC[1][3] ? 1 : 2, a = here[j], b = prev[j];
        next = (next + 1) % N;
        vel[k] = (Math.random() - 0.5) * 1.6; vel[k + 1] = -0.5 - Math.random() * 0.7; vel[k + 2] = 16 + Math.random() * 8;
        if (seed[i] < STREAM) { const a2 = here[2], b2 = prev[2];   // the stream: out of the underside, falling and trailing aft
          vel[k] = (Math.random() - 0.5) * 0.25; vel[k + 1] = -4.5 - Math.random() * 0.6; vel[k + 2] = 12 + Math.random() * 2;
          pos[k] = b2.x + (a2.x - b2.x) * f + vel[k] * lag; pos[k + 1] = b2.y + (a2.y - b2.y) * f + vel[k + 1] * lag; pos[k + 2] = b2.z + (a2.z - b2.z) * f + vel[k + 2] * lag;
          age[i] = lag / LIFE; continue; }
        pos[k] = b.x + (a.x - b.x) * f + (Math.random() - 0.5) * 0.4 + vel[k] * lag;
        pos[k + 1] = b.y + (a.y - b.y) * f + (Math.random() - 0.5) * 0.08 + vel[k + 1] * lag;
        pos[k + 2] = b.z + (a.z - b.z) * f + (Math.random() - 0.5) * 0.3 + vel[k + 2] * lag;
        age[i] = lag / LIFE;
      }
      SRC.forEach((o, j) => prev[j].copy(here[j]));
      geo.attributes.position.needsUpdate = true; geo.attributes.aAge.needsUpdate = true;
    },
  };
}
