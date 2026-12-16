// The hold's flashlight (Stage A, target frame 6), added by hold.js:
//  - the walker's red-filtered flashlight: the hold's one live light, a spot from the eye resting on the sleeper,
//    with its beam made visible in the dusty air (an additive cone) and the dust motes in it.
// Cost: 2 draws (beam, motes), 0 extra lights.
import * as THREE from 'three';
import { loadPerson } from './people.js';

// Round 3 (frame 6): the crewman holding it, standing in the aisle up ahead on the left, turned to the cargo.
// Upright and busy, a silhouette against the red hatch (never a casualty). tools/people.py crew-standing.glb.
const MAN = { x: 0.88, z: -6.0, yaw: 0.8 }, LENS = [0.17, 0.21, -0.775];   // LENS: the torch tip in the figure's frame (people.py prints it)

export function addHoldCrew(ctx, root, Y0, pallet, wrap) {
  // The flashlight rests on the first cargo pallet (the loadmaster was cut, owner 15 Dec: props fill the space).
  const [px, pz, , ph] = pallet;
  const LIT = new THREE.Vector3(px + 0.45, Y0 + ph * 0.7, pz + 2.0);   // round 3: the next pallet's netted side, across the aisle from him
  const man = new THREE.Group(); man.position.set(MAN.x, Y0 + 0.98, MAN.z); man.rotation.y = MAN.yaw; root.add(man);
  loadPerson(ctx, 'crew-standing', wrap).then((g) => man.add(g));
  const lensAt = new THREE.Vector3(...LENS).applyEuler(man.rotation).add(man.position);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.9, 0.5) }));
  lens.position.copy(lensAt); root.add(lens);

  // Flashlight: spot from just below and right of the eye, red-filtered (night vision).
  const spot = new THREE.SpotLight(0xff4030, 40, 16, 0.24, 0.6, 1.2);
  const aim = new THREE.Object3D(); spot.target = aim; root.add(spot, aim);
  // The beam in the dusty air: a soft shaft drawn as a quad that always turns its face to the camera (axial
  // billboard), widening from the lens to the far end, brightest along its core and fading with distance.
  const beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uK: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uK; varying vec2 vUv; void main() {
      float across = 1.0 - abs(vUv.x * 2.0 - 1.0), core = pow(across, 1.6) + 0.6 * pow(across, 8.0);
      float along = smoothstep(0.0, 0.04, vUv.y) * pow(1.0 - vUv.y, 1.4);
      gl_FragColor = vec4(vec3(1.0, 0.25, 0.16) * core * along * 1.0 * uK, 1.0); }` });
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
  bg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2));
  bg.setIndex([0, 1, 2, 1, 3, 2]);
  const beam = new THREE.Mesh(bg, beamMat); beam.frustumCulled = false;
  beam.renderOrder = 30; root.add(beam);
  const side = new THREE.Vector3(), toCam = new THREE.Vector3(), far = new THREE.Vector3();
  function shaft(eye, dir, camPos, len, w0, w1) {
    far.copy(eye).addScaledVector(dir, len);
    toCam.copy(camPos).sub(eye); side.crossVectors(dir, toCam).normalize();
    const p = bg.attributes.position;
    p.setXYZ(0, eye.x - side.x * w0, eye.y - side.y * w0, eye.z - side.z * w0); p.setXYZ(1, eye.x + side.x * w0, eye.y + side.y * w0, eye.z + side.z * w0);
    p.setXYZ(2, far.x - side.x * w1, far.y - side.y * w1, far.z - side.z * w1); p.setXYZ(3, far.x + side.x * w1, far.y + side.y * w1, far.z + side.z * w1);
    p.needsUpdate = true;
  }
  // Dust motes drifting in the air near the eye; additive, only bright where the beam is.
  const N = 260, mp = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) mp.set([(Math.random() - 0.5) * 2.4, Y0 + 0.4 + Math.random() * 2.2, Math.random() * 8], i * 3);
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const motesU = { uT: { value: 0 }, uEye: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector3() }, uPr: { value: ctx.renderer.getPixelRatio() } };
  const motes = new THREE.Points(mg, new THREE.ShaderMaterial({ uniforms: motesU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uT, uPr; uniform vec3 uEye, uDir; varying float vA;
      void main() { vec3 p = position + vec3(0.05 * sin(uT * 0.3 + position.y * 3.0), 0.04 * sin(uT * 0.2 + position.x * 5.0), uEye.z);
        vec3 d = p - uEye; float along = dot(d, uDir), off = length(d - uDir * along);
        vA = step(0.2, along) * smoothstep(0.12 + along * 0.28, 0.0, off) * smoothstep(9.0, 2.0, along);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = uPr * 2.0; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; void main() { gl_FragColor = vec4(vec3(1.0, 0.55, 0.45) * vA, 1.0); }` }));
  motes.frustumCulled = false; root.add(motes);

  const dir = new THREE.Vector3(), eye = new THREE.Vector3();
  return {
    light: spot,
    update(dt, t) {
      const cam = ctx.camera;
      eye.copy(lensAt);   // round 3: from the standing crewman's torch
      dir.copy(LIT).sub(eye).normalize();   // resting on the sleeper (camera and hold share the tanker's frame)
      spot.position.copy(eye); aim.position.copy(eye).addScaledVector(dir, 6);
      shaft(eye, dir, cam.position, Math.min(eye.distanceTo(LIT), 7), 0.03, 0.75);
      motesU.uT.value = t; motesU.uEye.value.copy(eye); motesU.uDir.value.copy(dir);
    },
  };
}
