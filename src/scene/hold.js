// Cargo hold (Claude, Stage 2 step 2 draft, beat 2): the walk aft from the cockpit to the boom pod, in red night
// lighting. A long dark tube: quilted insulation blankets on the walls, ribbed ceiling, roller tracks on the floor,
// folded red-webbing troop seats, one strapped pallet, a row of dim red ceiling lights, and at the aft end the
// bulkhead with the lit way down to the boom pod. Nothing outside is drawn from here (no windows worth it).
// Built in the tanker's frame, drawn only in the hold view. Cost: 7 draws, ~10k triangles, 1 live light.
import * as THREE from 'three';
import { bake, Box, canvasTex, viewGate } from './util.js';
import { loadJet } from './jet-load.js';
import { addHoldCrew } from './hold-crew.js';

const Y0 = -3.3, R = 1.75, CY = -2.0, Z0 = -27, Z1 = -2;   // floor height, tube radius and centre, fore and aft ends

function quiltTex() {
  return canvasTex(512, 512, (g, W, H) => {
    g.fillStyle = '#4b4f47'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 64) for (let x = 0; x < W; x += 64) {   // padded squares, stitched
      const gr = g.createRadialGradient(x + 32, y + 32, 4, x + 32, y + 32, 44);
      gr.addColorStop(0, '#5d6258'); gr.addColorStop(1, '#30332e'); g.fillStyle = gr; g.fillRect(x, y, 64, 64);
    }
    g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 2;
    for (let i = 0; i <= W; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, H); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(W, i); g.stroke(); }
  });
}
function floorTex() {
  return canvasTex(512, 512, (g, W, H) => {
    g.fillStyle = '#2a2b2c'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.25})`; g.fillRect(Math.random() * W, Math.random() * H, 4, 4); }
    for (const x of [96, 416]) {   // roller tracks
      g.fillStyle = '#18191a'; g.fillRect(x - 30, 0, 60, H);
      for (let y = 8; y < H; y += 32) { g.fillStyle = '#6a6e72'; g.fillRect(x - 22, y, 44, 14); }
    }
    g.fillStyle = '#7a6a2a'; for (let y = 0; y < H; y += 128) g.fillRect(240, y, 32, 60);   // walkway stripe
  });
}

export function create(ctx) {
  const root = new THREE.Group();
  ctx.plane.add(root);
  const L = Z1 - Z0, quilt = quiltTex(), floor = floorTex();
  quilt.wrapS = quilt.wrapT = THREE.RepeatWrapping; quilt.repeat.set(L / 1.2, 4);
  floor.wrapS = floor.wrapT = THREE.RepeatWrapping; floor.repeat.set(1, L / 3);
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); root.add(m); return m; };

  // Walls and ceiling: an open cylinder seen from inside, floor cut off.
  const a0 = Math.acos((Y0 - CY) / R);   // angle from the top down to the floor line
  const wall = new THREE.CylinderGeometry(R, R, L, 48, 1, true, -a0 + Math.PI, 2 * a0 - 2 * Math.PI + 2 * Math.PI);
  wall.rotateX(Math.PI / 2).translate(0, CY, (Z0 + Z1) / 2);
  add(wall, new THREE.MeshStandardMaterial({ color: 0x7c8088, map: quilt, roughness: 1, side: THREE.BackSide, emissive: 0x66708a, emissiveMap: quilt }));
  const fl = add(new THREE.PlaneGeometry(2 * Math.sqrt(R * R - (Y0 - CY) ** 2), L).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6a6c70, map: floor, roughness: 0.9, emissive: 0x181a20, emissiveMap: floor }));
  fl.position.set(0, Y0, (Z0 + Z1) / 2);

  // Ribs (frames) every 1.5 m, the ceiling duct, and both end bulkheads (one draw).
  const metal = new THREE.MeshStandardMaterial({ color: 0x3a3e40, roughness: 0.7, metalness: 0.4 });
  const ribs = [];
  for (let z = Z0 + 0.75; z < Z1; z += 1.5) ribs.push([new THREE.TorusGeometry(R - 0.05, 0.05, 6, 40, Math.PI * 1.1), 0, CY, z, 0, 0, -0.05 * Math.PI]);
  ribs.push([Box(0.5, 0.22, L, 1), 0, CY + R - 0.2, (Z0 + Z1) / 2]);
  ribs.push([Box(3.6, 3.6, 0.1, 1), 0, CY, Z0], [Box(1.3, 3.6, 0.1, 1), -1.15, CY, Z1], [Box(1.3, 3.6, 0.1, 1), 1.15, CY, Z1], [Box(1.0, 1.4, 0.1, 1), 0, CY + 1.1, Z1]);
  add(bake(ribs), metal);

  // Hand rails along both walls with gear hung on them, the ceiling light strip (one draw).
  const rails = [[Box(0.36, 0.08, L, 1), 0, CY + R - 0.08, (Z0 + Z1) / 2]];
  for (const s of [-1, 1]) {
    rails.push([new THREE.CylinderGeometry(0.02, 0.02, L, 6).rotateX(Math.PI / 2), s * 1.5, CY + 0.25, (Z0 + Z1) / 2]);
    for (let z = Z0 + 2.2; z < Z1 - 1; z += 2.7 + (z % 2)) {   // hanging bags and coiled cables
      if ((z * 7 | 0) % 3) rails.push([new THREE.CapsuleGeometry(0.09, 0.22, 3, 8), s * 1.44, CY - 0.05, z]);
      else rails.push([new THREE.TorusGeometry(0.16, 0.035, 6, 14), s * 1.45, CY - 0.05, z, 0, Math.PI / 2, 0]);
    }
  }
  add(bake(rails), new THREE.MeshStandardMaterial({ color: 0x3c3f36, roughness: 0.9 }));

  // Troop seats along both walls (red webbing), forward half; the Meshy props fill the rest (one draw each).
  const web = new THREE.MeshStandardMaterial({ color: 0x5a1c16, roughness: 1 });
  const seats = [];
  for (const s of [-1, 1]) for (let z = Z0 + 1; z < Z0 + 9; z += 0.55) seats.push([Box(0.06, 0.6, 0.46, 1), s * 1.42, -2.55, z, 0, 0, s * 0.12], [Box(0.45, 0.05, 0.42, 1), s * 1.18, -2.92, z]);
  add(bake(seats), web);
  // Meshy props (owner-approved hold reference): pallets under nets, a crew cot, gear stacks. Each loads once and
  // is copied (copies share geometry and texture; one draw each). [name, x, z, yaw, size (longest side, m)]
  // Kept out of the walk aft (story: x 0, z -24 to -13): cargo either side of a clear aisle |x| < 0.3. [.., lift]
  const PLACE = [['pallet', 0.78, -16.2, 0, 1.0], ['pallet', 0.78, -16.2, 0.06, 1.0, 0.32], ['pallet', 0.78, -15.0, -0.03, 1.0],
    ['pallet', 0.78, -11.6, 0.02, 1.0], ['pallet', 0.78, -11.6, -0.05, 1.0, 0.32], ['pallet', -0.78, -9.5, 0, 1.0], ['pallet', -0.78, -8.4, 0.04, 1.0],
    ['cot', -0.85, -18.5, Math.PI / 2, 1.9], ['gear', -0.85, -15.4, 0.3, 0.9], ['gear', 0.82, -20.6, -0.4, 0.9], ['gear', -0.85, -12.6, 0.2, 0.8],
    ['gear', 0.85, -6, -0.4, 1.0], ['gear', -0.9, -4.5, 0.2, 0.9]];
  for (const name of new Set(PLACE.map((p) => p[0]))) {
    const holder = new THREE.Group();
    loadJet(ctx, name, holder, { roughness: 1 }, 'props').then((mesh) => {
      const box = new THREE.Box3().setFromObject(mesh), size = box.getSize(new THREE.Vector3());
      for (const [n, x, z, yaw, len, lift = 0] of PLACE) {
        if (n !== name) continue;
        const k = len / Math.max(size.x, size.z), c = mesh.clone();
        c.scale.multiplyScalar(k); c.position.set(-(box.min.x + box.max.x) / 2 * k, -box.min.y * k, -(box.min.z + box.max.z) / 2 * k);
        const g = new THREE.Group(); g.add(c); g.rotation.y = yaw; g.position.set(x, Y0 + lift, z); root.add(g);
      }
    }).catch(() => {});
  }

  // Dim red ceiling lights (HDR, they glow in post) and the lit doorway down to the pod at the aft end.
  const lamps = [];
  for (let z = Z0 + 1.5; z < Z1; z += 3) for (const s of [-1, 1]) lamps.push([Box(0.18, 0.04, 0.35, 1), s * 0.55, CY + R - 0.12, z, 0, 0, s * 0.35]);
  add(bake(lamps), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 0.05, 0.03) }));
  const door = add(new THREE.PlaneGeometry(1.0, 2.1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.18, 0.1) }));
  door.position.set(0, Y0 + 1.05, Z1 + 0.06);

  // One red point light that walks with the camera, so the nearest ribs and blankets catch the light.
  // Stage A (target frame 6): the live light is now the walker's flashlight (hold-crew.js), plus the sleeping loadmaster.
  const crew = addHoldCrew(ctx, root, Y0);
  // Hide what can't be seen from inside a windowless tube (mountains, cloud, the night sky deck).
  // ...and no moonlight in here: only the red lamps light the hold.
  // Entering the hold saves the outside lights and hides the outside; leaving puts them back.
  const T = (ctx.tint ||= {}), keep = {};
  const OUT = ['terrain', 'cloud'];
  const gate = viewGate(ctx, 'hold', root, () => {
    if (T.moonLight) { keep.moon = T.moonLight.intensity; keep.shadow = T.moonLight.castShadow; T.moonLight.intensity = 0; T.moonLight.castShadow = false; }
    if (T.skyLight) { keep.sky = T.skyLight.intensity; T.skyLight.intensity = 2.6; }   // Stage A: cool moonlit fill from the portholes
    for (const k of OUT) if (ctx.benchTargets[k]) ctx.benchTargets[k].object.visible = false;
  }, () => {
    if (T.moonLight) { T.moonLight.intensity = keep.moon; T.moonLight.castShadow = keep.shadow; }
    if (T.skyLight) T.skyLight.intensity = keep.sky;
    for (const k of OUT) if (ctx.benchTargets[k]) ctx.benchTargets[k].object.visible = true;
  });
  ctx.benchTargets.hold = { object: root, label: 'Hold hidden' };
  return {
    update() {
      if (!gate()) return;
      crew.update(1 / 30, performance.now() / 1000);
      for (const k of OUT) if (ctx.benchTargets[k]) ctx.benchTargets[k].object.visible = false;   // terrain arrives late
    },
  };
}
