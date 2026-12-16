// Wingtip vapour (Stage A round 3, target frame 4): at dawn, in the cold wet air, a thin white trail streams back
// from each of the receiver's wingtips, slowly widening and fading, and the trails keep the jet's small drift and
// rolls as curves. Two camera-facing ribbons in one draw, built in world space like the fuel leak (leak.js): each
// trail keeps a history of where its tip was, carried aft by the airflow. On only while the dawn is up (ctx.tod /
// the story's dawn), never at night. Cost: 1 draw, 0 lights, 192 triangles, a few µs of script.
import * as THREE from 'three';

const M = 30, STEP = 0.03, AIR = 26;   // Mac run: 87 m steady trails read as two laser lines; now ~23 m, faint, broken into wisps

export function create(ctx) {
  const n = 2 * M * 2;   // two trails, M points, two sides
  const pos = new Float32Array(n * 3), nxt = new Float32Array(n * 3), side = new Float32Array(n), u = new Float32Array(n);
  const idx = [];
  for (let t = 0; t < 2; t++) for (let i = 0; i < M; i++) {
    const v = (t * M + i) * 2; side[v] = -1; side[v + 1] = 1; u[v] = u[v + 1] = i / (M - 1);
    if (i < M - 1) idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aNext', new THREE.BufferAttribute(nxt, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSide', new THREE.BufferAttribute(side, 1));
  geo.setAttribute('aU', new THREE.BufferAttribute(u, 1));
  geo.setIndex(idx);
  const U = { uK: { value: 0 }, uT: { value: 0 }, uCol: { value: new THREE.Color(1.0, 0.86, 0.72) } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aNext; attribute float aSide, aU; varying float vU, vS;
      void main() {
        vec4 a = modelViewMatrix * vec4(position, 1.0), b = modelViewMatrix * vec4(aNext, 1.0);
        vec3 dir = b.xyz - a.xyz; if (dot(dir, dir) < 1e-6) dir = vec3(0.0, 0.0, 1.0);
        vec3 off = normalize(cross(normalize(dir), normalize(-a.xyz)));
        float w = mix(0.08, 1.1, pow(aU, 0.7));                 // thin at the tip, spreading as it ages
        a.xyz += off * aSide * w;
        vU = aU; vS = aSide;
        gl_Position = projectionMatrix * a;
      }`,
    fragmentShader: `uniform float uK, uT; uniform vec3 uCol; varying float vU, vS;
      float h(float x) { return fract(sin(x * 91.7) * 4375.5); }
      float n(float x) { float i = floor(x), f = fract(x); return mix(h(i), h(i + 1.0), f * f * (3.0 - 2.0 * f)); }
      void main() {
        float parcel = uT - vU * ${(M * STEP).toFixed(2)};       // the air it was shed into: puffs stay with the air
        float puff = smoothstep(0.45, 0.85, n(parcel * 9.0) * 0.7 + n(parcel * 23.0 + vS * 0.6) * 0.3);
        float core = 1.0 - vS * vS;                              // soft across the ribbon
        float a = core * puff * smoothstep(0.0, 0.04, vU) * pow(1.0 - vU, 2.0) * uK * 0.22;
        gl_FragColor = vec4(uCol, a);
      }` });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 30; mesh.visible = false;
  ctx.scene.add(mesh);
  ctx.benchTargets.vapour = { object: mesh, label: 'Vapour hidden' };

  const hist = [[], []], tip = new THREE.Vector3();
  for (let t = 0; t < 2; t++) for (let i = 0; i < M; i++) hist[t].push(new THREE.Vector3());
  let acc = 0, primed = false;
  return {
    update(dt) {
      const R = ctx.receiver, k = THREE.MathUtils.smoothstep(ctx.story?.dawn ?? ctx.tod ?? 0, 0.3, 0.7);
      const on = k > 0.01 && (ctx.story?.storm ?? 0) < 0.1 && R?.group?.visible && R.tips && ctx.view !== 'hold' && ctx.view !== 'cockpit' && ctx.view !== 'pod';   // story-run fix: not in the storm or the pod (from there the trails read as two white lines)
      mesh.visible = !!on;
      if (!on) { primed = false; return; }
      U.uK.value = k; U.uT.value += dt;
      R.group.updateWorldMatrix(true, false);
      acc += dt;
      const shift = acc >= STEP;
      if (shift) acc %= STEP;
      for (let t = 0; t < 2; t++) {
        const H = hist[t];
        tip.set(...R.tips[t]).applyMatrix4(R.group.matrixWorld);
        if (!primed) H.forEach((p, i) => p.copy(tip).add({ x: 0, y: -0.01 * i, z: AIR * STEP * i }));   // first frame: a straight trail
        for (const p of H) { p.z += AIR * dt; p.y -= 0.25 * dt; }
        if (shift) { const last = H.pop(); H.unshift(last); }
        H[0].copy(tip);
        for (let i = 0; i < M; i++) {
          const v = (t * M + i) * 2, p = H[i], q2 = H[Math.min(M - 1, i + 1)], q = i === M - 1 ? p.clone().multiplyScalar(2).sub(H[i - 1]) : q2;
          for (const s of [v, v + 1]) { pos.set([p.x, p.y, p.z], s * 3); nxt.set([q.x, q.y, q.z], s * 3); }
        }
      }
      primed = true;
      geo.attributes.position.needsUpdate = true; geo.attributes.aNext.needsUpdate = true;
    },
  };
}
