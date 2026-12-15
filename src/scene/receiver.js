// Receiver: one of the Meshy jets (owner-approved 15 Dec), holding below and behind the boom pod in moonlight.
// ?jet=a10 (default: the stress scene, the battle-damaged A-10 of beat 5) or ?jet=f15e (beats 3 and 4).
// Same contract as starter.js: ctx.receiver = { group, receptacle, home, offset, gust, name } for boom.js, plus
// ctx.receiver.leakPoint (an Object3D at the A-10's wing hole, for leak.js; null for the F-15E).
// Receptacles (read off the models): A-10 on the nose centre line ahead of the windscreen; F-15E on top of the
// left wing root, beside the intake. Damage, markings and formation lights come later, in code.
// Cost: 3 draws (jet, wingtip lights, receptacle ring + door), about 18-20k triangles, 2 lights (moon + sky);
// the moon casts the scene's one 1024² shadow, fitted around both jets.
import * as THREE from 'three';
import { loadJet } from './jet-load.js';

const JETS = {
  a10: { receptacle: [0, 0.3, -6.8], slope: 0.37, tips: [[-8.95, -0.35, 0.6], [8.95, -0.35, 0.6]], leak: [-5.3, -0.3, 0.1],
    seat: [0, 0.95, -4.6, 0, 0.55],
    look: { metalness: 0.1, roughness: 1 } },
  f15e: { receptacle: [-1.5, 0.1, -0.6], slope: 0, tips: [[-6.6, -0.3, 4.6], [6.6, -0.3, 4.6]], leak: null,
    seat: [0, 0.85, -4.7, 0.9, 0.85],   // receptacle behind the pilot: look up and back over the left shoulder
    look: { metalness: 0, roughness: 1 } },
};

export function create(ctx) {
  const root = new THREE.Group();
  ctx.scene.add(root);

  // The two live lights (kept from starter.js). The moon casts the one shadow map, fitted around both jets.
  const moon = new THREE.DirectionalLight(0xbfcce8, 3.0);
  const aim = new THREE.Object3D(); aim.position.set(0, -5, 6);
  moon.target = aim;
  moon.position.copy(aim.position).addScaledVector(new THREE.Vector3(-400, 600, 900).normalize(), 80);
  moon.castShadow = true;
  const sc = moon.shadow.camera;
  sc.left = -26; sc.right = 26; sc.top = 26; sc.bottom = -26; sc.near = 40; sc.far = 125;
  moon.shadow.mapSize.set(1024, 1024); moon.shadow.bias = -0.0004; moon.shadow.normalBias = 0.03;
  const sky = new THREE.HemisphereLight(0x3a4870, 0x0a0d16, 0.8);
  root.add(moon, aim, sky);
  Object.assign(ctx.tint ||= {}, { moonLight: moon, skyLight: sky });   // dawn.js: time of day

  const name = JETS[new URLSearchParams(location.search).get('jet')] ? new URLSearchParams(location.search).get('jet') : 'a10';
  const J = JETS[name];
  const jet = new THREE.Group();
  loadJet(ctx, name, jet, J.look);

  // Wingtip nav lights: red to port (-X), green to starboard (+X). One draw.
  const tipGeo = new THREE.BoxGeometry(0.12, 0.12, 0.25);
  const tips = new THREE.InstancedMesh(tipGeo, new THREE.MeshBasicMaterial(), 2);
  J.tips.forEach((p, i) => { tips.setMatrixAt(i, new THREE.Matrix4().makeTranslation(...p));
    tips.setColorAt(i, p[0] > 0 ? new THREE.Color(0.25, 3.2, 0.7) : new THREE.Color(3.2, 0.25, 0.18)); });
  tips.computeBoundingSphere();
  jet.add(tips);

  // Receptacle: the refuelling door on the nose, lit ring (as starter.js).
  const lit = (c) => new THREE.MeshBasicMaterial({ color: c });
  const receptacle = new THREE.Object3D();
  receptacle.name = 'receptacle';
  receptacle.position.set(...J.receptacle);
  receptacle.rotation.x = -J.slope;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 6, 16).rotateX(Math.PI / 2), lit(new THREE.Color(1.6, 1.5, 1.2)));
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.2, 12).rotateX(-Math.PI / 2).translate(0, 0.012, 0), lit(0x050608));
  receptacle.add(ring, hole);
  jet.add(receptacle);

  // Where the fuel leaves the wing hole (leak.js reads its world position).
  let leakPoint = null;
  if (J.leak) { leakPoint = new THREE.Object3D(); leakPoint.position.set(...J.leak); jet.add(leakPoint); }

  root.add(jet);
  ctx.benchTargets.receiver = { object: jet, label: 'Receiver hidden' };
  // boom.js sets `home` (where the jet sits so the receptacle meets a mid-envelope boom) before the first frame.
  ctx.receiver = { group: jet, receptacle, home: new THREE.Vector3(0, -12, 20), offset: new THREE.Vector3(), gust: 1, leakPoint, name,
    seat: { x: J.seat[0], y: J.seat[1], z: J.seat[2], yaw: J.seat[3], pitch: J.seat[4] } };   // the pilot's eye, for main.js's receiver view

  return {
    update(dt, t) {
      // A lazy drift, like a receiver holding formation by hand. `gust` scales it (turbulence: the integrator).
      const g = ctx.receiver.gust, o = ctx.receiver.offset;
      o.set(Math.sin(t * 0.31) * 0.55 + Math.sin(t * 0.83 + 2) * 0.15,
        Math.sin(t * 0.23 + 1) * 0.35 + Math.sin(t * 0.71) * 0.1,
        Math.sin(t * 0.19 + 4) * 0.45).multiplyScalar(g);
      jet.position.copy(ctx.receiver.home).add(o);
      jet.rotation.z = Math.sin(t * 0.31 + 0.6) * 0.035 * g;
      jet.rotation.x = Math.sin(t * 0.23 + 2.2) * 0.015 * g;
    },
  };
}
