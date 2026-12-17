// Receiver: one of the Meshy jets (owner-approved 15 Dec), holding below and behind the boom pod in moonlight.
// ?jet=a10 (default: the stress scene, the battle-damaged A-10 of beat 5) or ?jet=f15e (beats 3 and 4).
// Same contract as starter.js: ctx.receiver = { group, receptacle, home, offset, gust, name } for boom.js, plus
// ctx.receiver.leakPoint (the A-10's wing hole, for leak.js), script/roll/replay (the story) and setJet(name).
// Receptacles (read off the models): A-10 on the nose centre line ahead of the windscreen; F-15E on top of the
// left wing root, beside the intake. Damage, markings and formation lights come later, in code.
// Cost (the jet showing): 3 draws (jet, wingtip lights, receptacle ring + door), about 18-20k triangles, 2 lights (moon + sky);
// the moon casts the scene's one 1024² shadow, fitted around both jets.
import * as THREE from 'three';
import { loadJet } from './jet-load.js';

const JETS = {
  a10: { receptacle: [0, 0.3, -6.8], slope: 0.37, tips: [[-8.95, -0.35, 0.6], [8.95, -0.35, 0.6]], leak: [-5.3, -0.3, 0.1],
    seat: [0, 0.95, -4.6, 0, 0.55],
    look: { metalness: 0.1, roughness: 1 } },
  f15e: { receptacle: [-1.85, 0.02, -1.4], slope: 0, tips: [[-6.6, -0.3, 4.6], [6.6, -0.3, 4.6]], leak: null,
    seat: [0, 0.85, -4.7, 1.2, 0.85],   // receptacle behind the pilot: look up and back over the left shoulder (boom in frame)
    look: { metalness: 0, roughness: 1 } },
};

// The receptacle's lit ring and dark door in one mesh (vertex colours), so it costs one draw.
function ringAndHole() {
  const parts = [[new THREE.TorusGeometry(0.22, 0.04, 6, 16).rotateX(Math.PI / 2), [1.6, 1.5, 1.2]],
    [new THREE.CircleGeometry(0.2, 12).rotateX(-Math.PI / 2).translate(0, 0.012, 0), [0.0016, 0.0018, 0.0025]]];
  const pos = [], col = [];
  for (const [g0, c] of parts) { const g = g0.toNonIndexed(), p = g.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) { pos.push(p[i], p[i + 1], p[i + 2]); col.push(...c); } }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true }));
}

export function create(ctx) {
  const root = new THREE.Group();
  ctx.scene.add(root);

  // The two live lights (kept from starter.js). The moon casts the one shadow map, fitted around both jets.
  const moon = new THREE.DirectionalLight(0xbfcce8, 2.3);   // Stage A: darker jets, glints carry them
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

  // Both jets are built (the story flies the F-15E in beats 3-4 and the A-10 in 5-6); one shows at a time.
  // ?jet= picks which one shows first. ctx.jets = { a10, f15e }: each a Group holding the mesh (named after the
  // jet), its wingtip lights, receptacle and (A-10) leak point. ctx.receiver.setJet(name) swaps them.
  const tipGeo = new THREE.BoxGeometry(0.12, 0.12, 0.25);
  const built = {};
  ctx.jets = {};
  for (const [jn, J] of Object.entries(JETS)) {
    const jet = new THREE.Group();
    jet.name = jn + '-group';
    loadJet(ctx, jn, jet, J.look);

    // Wingtip nav lights: red to port (-X), green to starboard (+X). One draw.
    const tips = new THREE.InstancedMesh(tipGeo, new THREE.MeshBasicMaterial(), 2);
    J.tips.forEach((p, i) => { tips.setMatrixAt(i, new THREE.Matrix4().makeTranslation(...p));
      tips.setColorAt(i, p[0] > 0 ? new THREE.Color(0.25, 3.2, 0.7) : new THREE.Color(3.2, 0.25, 0.18)); });
    tips.computeBoundingSphere();
    jet.add(tips);

    // Receptacle: the refuelling door, lit ring (as starter.js).
    const receptacle = new THREE.Object3D();
    receptacle.name = 'receptacle';
    receptacle.position.set(...J.receptacle);
    receptacle.rotation.x = -J.slope;
    receptacle.add(ringAndHole());   // round 3: one draw (lit ring + dark door, vertex colours)
    jet.add(receptacle);

    // Where the fuel leaves the wing hole (leak.js reads its world position).
    let leakPoint = null;
    if (J.leak) { leakPoint = new THREE.Object3D(); leakPoint.position.set(...J.leak); jet.add(leakPoint); }
    root.add(jet);
    ctx.jets[jn] = jet;
    built[jn] = { jet, receptacle, leakPoint, tips: J.tips, seat: { x: J.seat[0], y: J.seat[1], z: J.seat[2], yaw: J.seat[3], pitch: J.seat[4] } };
  }
  const first = JETS[new URLSearchParams(location.search).get('jet')] ? new URLSearchParams(location.search).get('jet') : 'a10';
  // Bench: hides whichever jet is showing (the hidden one is already off).
  ctx.benchTargets.receiver = { object: { set visible(v) { built[ctx.receiver.name].jet.visible = v; }, get visible() { return built[ctx.receiver.name].jet.visible; } }, label: 'Receiver hidden' };
  // boom.js sets `home` (where the jet sits so the receptacle meets a mid-envelope boom) before the first frame,
  // and again (ctx.boom.placeReceiver) whenever the jet changes. `script` = an extra offset the story moves
  // (joining from the wing, pre-contact, breakaway, peel-off); `replay` = a recorded pose that overrides all.
  ctx.receiver = { group: null, receptacle: null, home: new THREE.Vector3(0, -12, 20), offset: new THREE.Vector3(), gust: 1,
    leakPoint: built.a10.leakPoint, name: first, seat: null, script: new THREE.Vector3(), roll: 0, replay: null,
    setJet(n) {
      if (!built[n]) return;
      for (const k in built) built[k].jet.visible = k === n;
      Object.assign(ctx.receiver, { name: n, group: built[n].jet, receptacle: built[n].receptacle, seat: built[n].seat, tips: built[n].tips });
      ctx.boom?.placeReceiver?.();
    } };
  ctx.receiver.setJet(first);

  return {
    update(dt, t) {
      const R = ctx.receiver, jet = R.group;
      if (R.replay) { jet.position.copy(R.replay.pos); jet.rotation.set(R.replay.rx, 0, R.replay.rz); return; }
      // A lazy drift, like a receiver holding formation by hand. `gust` scales it (turbulence: the integrator).
      const g = R.gust, o = R.offset;
      o.set(Math.sin(t * 0.31) * 0.55 + Math.sin(t * 0.83 + 2) * 0.15,
        Math.sin(t * 0.23 + 1) * 0.35 + Math.sin(t * 0.71) * 0.1,
        Math.sin(t * 0.19 + 4) * 0.45).multiplyScalar(g);
      jet.position.copy(R.home).add(o).add(R.script);
      jet.rotation.z = Math.sin(t * 0.31 + 0.6) * 0.035 * g + R.roll;
      jet.rotation.x = Math.sin(t * 0.23 + 2.2) * 0.015 * g;
    },
  };
}
