// The hold's people and the flashlight (Stage A, target frame 6), added by hold.js:
//  - the loadmaster asleep on the crew cot: curled on his side towards the wall, head on a rolled jacket, a knit cap
//    and his jacket pulled over his shoulders, knees drawn up, one boot over the edge. He breathes (slow rise and
//    fall) and shifts once in a while, so he reads as asleep, never as a casualty. No face (turned to the wall).
//  - the walker's red-filtered flashlight: the hold's one live light becomes a spot from the eye, with its beam made
//    visible in the dusty air (an additive cone) and the dust motes in it.
// Cost: 3 draws (body, beam, motes), ~3k triangles, 0 extra lights (it replaces hold.js's point lamp).
import * as THREE from 'three';
import { bake } from './util.js';

const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10);

export function addHoldCrew(ctx, root, Y0) {
  // Sleeper on the cot (hold.js PLACE: cot at x -0.85, z -18.5, ~0.45 m high). Lies along the hold, head forward.
  const X = -0.92, Z = -18.6, Yb = Y0 + 0.62;
  const suit = new THREE.MeshStandardMaterial({ color: 0x4a5038, roughness: 1 });
  const body = new THREE.Group(); body.position.set(X, Yb, Z); root.add(body);
  const chest = new THREE.Group(); body.add(chest);
  const parts = (list, mat, parent) => { const m = new THREE.Mesh(bake(list), mat); parent.add(m); return m; };
  // Torso on its side (shoulder up), jacket over it, head on a rolled jacket, cap. Facing the wall (-x): we see his back.
  parts([[cap(0.17, 0.42), 0, 0.02, 0, Math.PI / 2, 0, 0.25],                 // chest and back, along z
    [new THREE.SphereGeometry(0.11, 12, 10), -0.02, 0.06, -0.52],              // head, turned to the wall
    [new THREE.SphereGeometry(0.115, 12, 8, 0, 6.3, 0, 1.6), -0.02, 0.09, -0.52, -0.3],   // knit cap
    [cap(0.06, 0.3), -0.12, -0.04, -0.36, 1.2, 0, 0.6],                         // under-arm as a pillow
    [new THREE.BoxGeometry(0.42, 0.13, 0.7), 0.04, 0.12, -0.02, 0.05, 0, 0.35],   // jacket pulled over the shoulders
  ], new THREE.MeshStandardMaterial({ color: 0x2d3226, roughness: 1 }), chest);
  parts([[cap(0.16, 0.12), 0, -0.02, 0.36, Math.PI / 2],                       // hips
    [cap(0.085, 0.36), -0.12, -0.04, 0.6, Math.PI / 2 - 0.6, 0.3, 0],         // thighs drawn up
    [cap(0.08, 0.36), -0.05, 0.08, 0.62, Math.PI / 2 - 0.7, 0.2, 0],
    [cap(0.065, 0.36), -0.1, -0.1, 0.86, Math.PI / 2 + 0.7, 0, 0],             // shins back down
    [cap(0.062, 0.36), 0.12, -0.22, 0.92, Math.PI / 2 + 1.2, 0, -0.5],        // one leg slipping over the edge
  ], suit, body);
  parts([[new THREE.BoxGeometry(0.1, 0.11, 0.26), -0.12, -0.12, 1.06, 0.4], [new THREE.BoxGeometry(0.1, 0.11, 0.26), 0.2, -0.45, 1.02, 0.2, 0, -0.4],
    [new THREE.BoxGeometry(0.5, 0.11, 0.18), 0.05, -0.08, -0.62, 0, 0.3, 0]],   // boots; the rolled jacket under his head
    new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.7 }), body);

  // Flashlight: spot from just below and right of the eye, red-filtered (night vision).
  const spot = new THREE.SpotLight(0xff8068, 26, 22, 0.34, 0.6, 1.1);
  const aim = new THREE.Object3D(); spot.target = aim; root.add(spot, aim);
  const beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uK: { value: 1 } },
    vertexShader: `varying float vZ; varying vec3 vN, vV; void main() { vZ = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uK; varying float vZ; varying vec3 vN, vV; void main() {
      float e = pow(abs(dot(vN, vV)), 2.0); gl_FragColor = vec4(vec3(1.0, 0.32, 0.22) * e * pow(vZ, 1.5) * 0.22 * uK, 1.0); }` });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 1.6, 1, 20, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2), beamMat);
  beam.renderOrder = 30; root.add(beam);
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
  let shift = 9;
  return {
    light: spot,
    update(dt, t) {
      const cam = ctx.camera;
      dir.set(-0.05, -0.12, -1).normalize().applyQuaternion(cam.quaternion);   // held low, aimed a little down and left of centre
      eye.copy(cam.position).add(new THREE.Vector3(-0.18, -0.3, 0).applyQuaternion(cam.quaternion));
      spot.position.copy(eye); aim.position.copy(eye).addScaledVector(dir, 6);
      beam.position.copy(eye); beam.lookAt(tmpW(root, eye.clone().addScaledVector(dir, -1)));
      beam.scale.set(1, 1, 7);
      motesU.uT.value = t; motesU.uEye.value.copy(eye); motesU.uDir.value.copy(dir);
      // breathing, and now and then a small shift of the shoulders: asleep, not still
      chest.scale.y = 1 + 0.035 * Math.sin(t * 1.25);
      chest.position.y = 0.01 * Math.sin(t * 1.25);
      shift -= dt; if (shift < 0) shift = 10 + Math.random() * 8;
      chest.rotation.z = 0.05 * Math.max(0, Math.sin((10 - shift) * 1.5)) * (shift > 8 ? 1 : 0);
    },
  };
}
// Object3D.lookAt wants world space; the hold is built in the tanker's frame.
function tmpW(root, local) { return root.localToWorld(local); }
