// Receiver stand-in (Claude, Stage 1): a grey F-15-sized jet holding below and behind the boom pod in moonlight,
// drifting like a pilot holding formation by hand. Shares ctx.receiver = { group, receptacle, home } for boom.js:
// `receptacle` is an Object3D at the refuelling door (F-15E: top of the left wing root). Replaced by the Meshy jets.
// Cost: 6 draws, about 1k triangles, 2 lights (moon + sky).
import * as THREE from 'three';

export function create(ctx) {
  const root = new THREE.Group();
  ctx.scene.add(root);

  const moon = new THREE.DirectionalLight(0xbfcce8, 3.0);
  moon.position.set(-400, 600, 900);
  root.add(moon, new THREE.HemisphereLight(0x3a4870, 0x0a0d16, 0.8));

  const grey = new THREE.MeshStandardMaterial({ color: 0x59606b, roughness: 0.6, metalness: 0.3 });
  // Nose towards -Z (towards the tanker). 19 m long, 13 m span.
  const jet = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.45, 17, 12).rotateX(Math.PI / 2), grey);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.5, 12).rotateX(-Math.PI / 2), grey);
  nose.position.z = -9.7;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(13, 0.25, 5), grey);
  wing.position.set(0, 0, 2.5);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.2, 2.5), grey);
  tail.position.set(0, 0, 7.8);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 6).scale(1, 0.7, 2.4),
    new THREE.MeshStandardMaterial({ color: 0x141a26, roughness: 0.15, metalness: 0.6 }));
  canopy.position.set(0, 0.75, -5.2);
  jet.add(body, nose, wing, tail, canopy);

  // Lights that glow through the film look: green formation strips, red/green wingtips, receptacle ring.
  const lit = (c) => new THREE.MeshBasicMaterial({ color: c });
  const strip = new THREE.BoxGeometry(0.08, 0.05, 1.4);
  for (const [x, z, ry] of [[0.9, -3.5, 0], [-0.9, -3.5, 0], [5.2, 2.3, 0.5], [-5.2, 2.3, -0.5]]) {
    const s = new THREE.Mesh(strip, lit(new THREE.Color(0.5, 2.2, 1.0)));
    s.position.set(x, 0.3, z); s.rotation.y = ry; jet.add(s);
  }
  const tipLight = new THREE.SphereGeometry(0.12, 6, 4);
  const red = new THREE.Mesh(tipLight, lit(new THREE.Color(4, 0.3, 0.2))); red.position.set(-6.5, 0.1, 3.5);
  const green = new THREE.Mesh(tipLight, lit(new THREE.Color(0.3, 4, 0.6))); green.position.set(6.5, 0.1, 3.5);
  jet.add(red, green);

  const receptacle = new THREE.Object3D();
  receptacle.position.set(-1.25, 0.85, -1.6);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 6, 16).rotateX(Math.PI / 2), lit(new THREE.Color(1.6, 1.5, 1.2)));
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.2, 12).rotateX(-Math.PI / 2), lit(0x050608));
  receptacle.add(ring, hole);
  jet.add(receptacle);

  root.add(jet);
  ctx.benchTargets.receiver = { object: jet, label: 'Receiver hidden' };
  // boom.js sets `home` (where the jet sits so the receptacle meets a mid-envelope boom) before the first frame.
  ctx.receiver = { group: jet, receptacle, home: new THREE.Vector3(0, -12, 20), offset: new THREE.Vector3(), gust: 1 };

  return {
    update(dt, t) {
      // A lazy drift, like a receiver holding formation by hand. `gust` scales it (turbulence later).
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
