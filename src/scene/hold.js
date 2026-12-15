// Cargo hold (Claude, Stage 2 step 2 draft, beat 2): the walk aft from the cockpit to the boom pod, in red night
// lighting. A long dark tube: quilted insulation blankets on the walls, ribbed ceiling, roller tracks on the floor,
// folded red-webbing troop seats, one strapped pallet, a row of dim red ceiling lights, and at the aft end the
// bulkhead with the lit way down to the boom pod. Nothing outside is drawn from here (no windows worth it).
// Built in the tanker's frame, drawn only in the hold view. Cost: 7 draws, ~10k triangles, 1 live light.
import * as THREE from 'three';
import { bake, Box, canvasTex } from './util.js';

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
  if (ctx.view !== 'hold') return {};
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
  add(wall, new THREE.MeshStandardMaterial({ color: 0xa07068, map: quilt, roughness: 1, side: THREE.BackSide, emissive: 0x1a0402 }));
  const fl = add(new THREE.PlaneGeometry(2 * Math.sqrt(R * R - (Y0 - CY) ** 2), L).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9a6a60, map: floor, roughness: 0.9, emissive: 0x120302 }));
  fl.position.set(0, Y0, (Z0 + Z1) / 2);

  // Ribs (frames) every 1.5 m, the ceiling duct, and both end bulkheads (one draw).
  const metal = new THREE.MeshStandardMaterial({ color: 0x3a3e40, roughness: 0.7, metalness: 0.4 });
  const ribs = [];
  for (let z = Z0 + 0.75; z < Z1; z += 1.5) ribs.push([new THREE.TorusGeometry(R - 0.05, 0.05, 6, 40, Math.PI * 1.1), 0, CY, z, 0, 0, -0.05 * Math.PI]);
  ribs.push([Box(0.5, 0.22, L, 1), 0, CY + R - 0.2, (Z0 + Z1) / 2]);
  ribs.push([Box(3.6, 3.6, 0.1, 1), 0, CY, Z0], [Box(1.3, 3.6, 0.1, 1), -1.15, CY, Z1], [Box(1.3, 3.6, 0.1, 1), 1.15, CY, Z1], [Box(1.0, 1.4, 0.1, 1), 0, CY + 1.1, Z1]);
  add(bake(ribs), metal);

  // Troop seats folded against both walls (red webbing) and one strapped cargo pallet (one draw each).
  const web = new THREE.MeshStandardMaterial({ color: 0x5a1c16, roughness: 1 });
  const seats = [];
  for (const s of [-1, 1]) for (let z = Z0 + 3; z < Z1 - 6; z += 0.55) seats.push([Box(0.06, 0.55, 0.45, 1), s * 1.45, -2.65, z, 0, 0, s * 0.2]);
  add(bake(seats), web);
  const cargo = new THREE.MeshStandardMaterial({ color: 0x4e4a3e, roughness: 0.9 });
  add(bake([[Box(2.0, 0.1, 2.2, 1), 0, Y0 + 0.05, -13], [Box(1.8, 0.9, 1.0, 1), 0, Y0 + 0.55, -13.5], [Box(1.2, 0.7, 0.9, 1), -0.2, Y0 + 0.45, -12.5],
    [Box(1.85, 0.03, 0.05, 1), 0, Y0 + 1.0, -13.5], [Box(0.05, 0.03, 2.2, 1), 0.5, Y0 + 1.02, -13]]), cargo);

  // Dim red ceiling lights (HDR, they glow in post) and the lit doorway down to the pod at the aft end.
  const lamps = [];
  for (let z = Z0 + 1.5; z < Z1; z += 3) for (const s of [-1, 1]) lamps.push([Box(0.18, 0.04, 0.35, 1), s * 0.55, CY + R - 0.12, z, 0, 0, s * 0.35]);
  add(bake(lamps), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.12, 0.06) }));
  const door = add(new THREE.PlaneGeometry(1.0, 2.1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.18, 0.1) }));
  door.position.set(0, Y0 + 1.05, Z1 + 0.06);

  // One red point light that walks with the camera, so the nearest ribs and blankets catch the light.
  const lamp = new THREE.PointLight(0xff2a18, 16, 10, 1.3);
  root.add(lamp);
  // Hide what can't be seen from inside a windowless tube (mountains, cloud, the night sky deck).
  // ...and no moonlight in here: only the red lamps light the hold.
  if (ctx.tint?.moonLight) { ctx.tint.moonLight.intensity = 0; ctx.tint.moonLight.castShadow = false; }
  if (ctx.tint?.skyLight) ctx.tint.skyLight.intensity = 0.15;
  ctx.benchTargets.hold = { object: root, label: 'Hold hidden' };
  return {
    update() {
      lamp.position.set(0, CY + R - 0.4, ctx.camera.position.z - 1.5);
      for (const k of ['terrain', 'cloud']) if (ctx.benchTargets[k]) ctx.benchTargets[k].object.visible = false;
    },
  };
}
