// Tanker: the Meshy KC-135R (assets/jets/kc135.glb, owner-approved 15 Dec) in ctx.plane (nose -Z, aft +Z, up +Y).
// tools/jets.mjs placed it so the tail cone sits over boom.js's hinge (0, -2.6, 3.6); the boom pod camera
// (0, -1.2, 0) is inside the tail, where the hull culls. No boom on the model: boom.js draws it. No markings yet.
// Lights are glowing emissive only (HDR MeshBasicMaterial, they bloom in post): two rows of pilot director lights
// under the forward fuselage, red/green wingtips, white tail light, a flashing red belly anti-collision beacon.
// The boom nozzle light is boom.js. Cost: 3 draws (+1 in the shadow pass), about 48k triangles, 0 lights.
import * as THREE from 'three';
import { loadJet } from './jet-load.js';

// Light spots on the model (metres, read off tools/jets.mjs's placement): belly line, wingtips, tail cone.
const BELLY = { y: -2.42, r: 2.2 };       // fuselage centre height and radius, forward section
const TIPS = [[-19.25, -2.55, -5.3], [19.25, -2.55, -5.3]];
const TAIL = [0, -1.8, 5.05];
const hull = (z, a, out = 0) => [Math.sin(a) * (BELLY.r + out), BELLY.y + Math.cos(a) * (BELLY.r + out), z];

export function create(ctx) {
  const group = new THREE.Group();
  group.name = 'tanker';
  ctx.plane.add(group);

  loadJet(ctx, 'kc135', group, { metalness: 0.1, roughness: 0.65 });

  // Steady lights: one InstancedMesh of small boxes with HDR per-instance colours (one draw).
  const steady = [];
  const RED = new THREE.Color(3.2, 0.25, 0.18), GREEN = new THREE.Color(0.25, 3.2, 0.7), WHITE = new THREE.Color(3, 2.9, 2.6);
  // Pilot director lights: two rows of 10 segments under the forward fuselage (left: elevation, right:
  // telescope). Red/amber ends ("up"/"down", "fore"/"aft"), green centre band, white index segments.
  const PDL = [RED, RED, new THREE.Color(3, 1.4, 0.2), GREEN, GREEN, new THREE.Color(2.6, 2.8, 2.4), GREEN, GREEN,
    new THREE.Color(3, 1.4, 0.2), RED];
  for (const s of [1, -1]) for (let k = 0; k < 10; k++) {
    const z = -23.7 + k * 0.5 + 0.25, p = hull(z, Math.PI - s * 0.42, 0.03);
    steady.push({ p, s: [0.32, 0.07, 0.38], c: PDL[k].clone().multiplyScalar(0.55), ry: 0, rz: s * 0.42 });
  }
  for (const p of TIPS) {   // wingtip nav lights: red to port (-X), green to starboard (+X)
    steady.push({ p, s: [0.14, 0.14, 0.3], c: p[0] > 0 ? GREEN : RED });
  }
  steady.push({ p: TAIL, s: [0.16, 0.16, 0.12], c: WHITE });   // tail light
  const box = new THREE.BoxGeometry(1, 1, 1);
  const inst = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: true }), steady.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  steady.forEach((l, i) => {
    q.setFromEuler(e.set(0, l.ry || 0, l.rz || 0));
    m.compose(new THREE.Vector3(...l.p), q, new THREE.Vector3(...l.s));
    inst.setMatrixAt(i, m); inst.setColorAt(i, l.c);
  });
  inst.computeBoundingSphere();
  group.add(inst);

  // Anti-collision beacon on the belly, mid fuselage: a red dome that double-flashes.
  const beaconMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.15, 0.01, 0.01) });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), beaconMat);
  const bp = hull(-9.7, Math.PI, -0.02);
  beacon.position.set(bp[0], bp[1], bp[2]);
  group.add(beacon);
  const ON = new THREE.Color(5, 0.35, 0.22), OFF = new THREE.Color(0.12, 0.01, 0.01);

  ctx.benchTargets.tanker = { object: group, label: 'Tanker hidden' };
  // Stage B fix: from the pod the tail light sat at the top of the window as a bloomed white blob (the real one is
  // hidden from the operator by the tail cone). Off in the pod view only.
  const tailI = steady.length - 1, BLACK = new THREE.Color(0, 0, 0);
  let tailView = null;

  return {
    update(dt, t) {
      const ph = t % 1.25;
      const lit = ph < 0.09 || (ph > 0.22 && ph < 0.31);
      beaconMat.color.copy(lit ? ON : OFF);
      if (tailView !== ctx.view) { tailView = ctx.view; inst.setColorAt(tailI, ctx.view === 'pod' ? BLACK : WHITE); inst.instanceColor.needsUpdate = true; }
    },
  };
}
