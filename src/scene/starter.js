// Starter stand-in (Claude, starter kit): a grey receiver jet holding below and behind the boom pod, in
// moonlight. The boom arrives with the touch-control prototype. Only here so the kit shows something; the stress test (Stage 1) replaces it.
// Cost: 3 draws, about 1k triangles, 1 light.
import * as THREE from 'three';

export function create(ctx) {
  const root = new THREE.Group();
  ctx.scene.add(root);

  const moon = new THREE.DirectionalLight(0xbfcce8, 3.0);
  moon.position.set(-400, 600, 900);
  root.add(moon, new THREE.HemisphereLight(0x3a4870, 0x0a0d16, 0.8));

  const grey = new THREE.MeshStandardMaterial({ color: 0x59606b, roughness: 0.6, metalness: 0.3 });
  // Receiver stand-in: fuselage, wings, tails, roughly F-15 sized (19 m long, 13 m span). Nose points at the tanker.
  const jet = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.0, 19, 12).rotateX(Math.PI / 2), grey);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(13, 0.25, 5), grey);
  wing.position.set(0, 0, 3);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.2, 2.5), grey);
  tail.position.set(0, 0, 8.5);
  jet.add(body, wing, tail);
  jet.position.set(0, -14, 26);
  root.add(jet);
  ctx.benchTargets.receiver = { object: jet, label: 'Receiver hidden' };

  return {
    update(dt, t) {
      // A lazy drift, like a receiver holding formation by hand.
      jet.position.x = Math.sin(t * 0.37) * 0.8;
      jet.position.y = -14 + Math.sin(t * 0.23 + 1) * 0.5;
      jet.rotation.z = Math.sin(t * 0.37 + 0.6) * 0.04;
    },
  };
}
