// Tanker cockpit (Claude, Stage 2 step 2 draft, beat 1): the night rendezvous seen from the jump seat behind the
// two pilots (backs of seats, headsets and shoulders only; no faces). Dark on purpose: a dim red flood, the glow
// of the 2009 Pacer CRAG flat-panel displays and standby gauges, the overhead panel's edge-lit lettering. Through
// the windscreen: the night sky, the receivers' lights (world). Built in the tanker's frame, drawn only in the
// cockpit view. Cost: 6 draws, ~6k triangles, 1 live light (the flood: the scene's third and last).
import * as THREE from 'three';
import { bake, Box, canvasTex } from './util.js';

export const EYE = { x: 0.15, y: -1.15, z: -29.6, yaw: 0, pitch: -0.1 };   // jump seat, just behind and between

// The main instrument panel: five flat-panel displays (moving-map, flight and engine pages) and round standbys.
function panelTex() {
  return canvasTex(2048, 512, (g, W, H) => {
    g.fillStyle = '#101214'; g.fillRect(0, 0, W, H);
    const mfd = (x, y, w, h, kind) => {
      g.fillStyle = '#26292c'; g.fillRect(x - 14, y - 14, w + 28, h + 28);
      g.fillStyle = '#020403'; g.fillRect(x, y, w, h);
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      if (kind === 'adi') {   // attitude: blue over brown, horizon, wings
        g.fillStyle = '#0d2a4a'; g.fillRect(x, y, w, h * 0.52); g.fillStyle = '#3a2410'; g.fillRect(x, y + h * 0.52, w, h);
        g.strokeStyle = '#e8f0ff'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y + h * 0.52); g.lineTo(x + w, y + h * 0.52); g.stroke();
        g.strokeStyle = '#ffd040'; g.lineWidth = 8; g.beginPath(); g.moveTo(x + w * 0.3, y + h * 0.55); g.lineTo(x + w * 0.45, y + h * 0.55);
        g.moveTo(x + w * 0.55, y + h * 0.55); g.lineTo(x + w * 0.7, y + h * 0.55); g.stroke();
        g.fillStyle = '#9fffb0'; g.font = 'bold 26px monospace'; g.fillText('285', x + 12, y + 40); g.fillText('FL260', x + w - 110, y + 40);
      } else if (kind === 'map') {   // moving map: track line, waypoints, the receivers as small green diamonds
        g.strokeStyle = '#2aff7a'; g.lineWidth = 3;
        for (let r = 1; r < 4; r++) { g.beginPath(); g.arc(x + w / 2, y + h * 0.9, r * h * 0.27, Math.PI, 2 * Math.PI); g.stroke(); }
        g.strokeStyle = '#ff40ff'; g.beginPath(); g.moveTo(x + w / 2, y + h * 0.9); g.lineTo(x + w * 0.62, y + h * 0.1); g.stroke();
        g.fillStyle = '#40e0ff'; for (const [a, b] of [[0.42, 0.5], [0.47, 0.44]]) g.fillRect(x + w * a, y + h * b, 12, 12);
        g.fillStyle = '#2aff7a'; g.font = 'bold 24px monospace'; g.fillText('TRK 247', x + 10, y + 30);
      } else {   // engine page: four columns of bars
        g.fillStyle = '#2aff7a'; g.font = 'bold 22px monospace'; g.fillText('N1   EGT   FF', x + 10, y + 30);
        for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) {
          g.fillStyle = k === 1 ? '#ffd040' : '#2aff7a'; g.fillRect(x + 20 + i * (w - 40) / 4, y + h - 30 - (60 + k * 30 + i * 4), 18, 50 + k * 26);
        }
      }
      g.restore();
    };
    mfd(60, 140, 300, 260, 'adi'); mfd(400, 140, 300, 260, 'map'); mfd(874, 150, 300, 240, 'eng');
    mfd(1348, 140, 300, 260, 'map'); mfd(1688, 140, 300, 260, 'adi');
    for (const x of [770, 1260]) for (const y of [190, 330]) {   // standby gauges
      g.fillStyle = '#26292c'; g.beginPath(); g.arc(x, y, 56, 0, 7); g.fill(); g.fillStyle = '#050607'; g.beginPath(); g.arc(x, y, 46, 0, 7); g.fill();
      g.strokeStyle = '#e8e2d0'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 30, y - 24); g.stroke();
    }
  });
}

function overheadTex() {
  return canvasTex(1024, 512, (g, W, H) => {
    g.fillStyle = '#141618'; g.fillRect(0, 0, W, H);
    g.textAlign = 'center';
    for (let r = 0; r < 6; r++) for (let c = 0; c < 12; c++) {
      const x = 50 + c * 82, y = 50 + r * 78;
      g.fillStyle = '#2a2d30'; g.fillRect(x - 26, y - 20, 52, 40);
      g.fillStyle = '#050607'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill();
      g.fillStyle = '#ff6a48'; g.font = 'bold 13px monospace'; g.fillText(['FUEL', 'PUMP', 'XFEED', 'ANTI-ICE', 'HYD', 'GEN'][r] + (c % 4 + 1), x, y + 34);
    }
  });
}

export function create(ctx) {
  if (ctx.view !== 'cockpit') return {};
  const root = new THREE.Group();
  ctx.plane.add(root);
  const shell = new THREE.MeshStandardMaterial({ color: 0x2b2f33, roughness: 0.8, metalness: 0.2 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.6, metalness: 0.3 });
  const suit = new THREE.MeshStandardMaterial({ color: 0x1c1f18, roughness: 1 });   // flight suits, hair, headsets: dark shapes
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); root.add(m); return m; };

  // Shell around the windscreen: glareshield, side consoles, window posts, roof, side walls (one draw).
  const Z = -32.3;   // instrument panel plane
  add(bake([
    [Box(2.6, 0.18, 0.7), 0, -1.62, Z + 0.05],                       // glareshield
    [Box(0.07, 0.75, 0.08), 0, -1.12, Z - 0.35, 0.35],               // centre windscreen post
    [Box(0.07, 0.75, 0.08), -0.85, -1.12, Z - 0.25, 0.35, 0.35], [Box(0.07, 0.75, 0.08), 0.85, -1.12, Z - 0.25, 0.35, -0.35],
    [Box(0.07, 0.6, 0.08), -1.2, -1.1, Z + 0.35, 0.2, 0.9], [Box(0.07, 0.6, 0.08), 1.2, -1.1, Z + 0.35, 0.2, -0.9],
    [Box(3.0, 0.08, 2.6), 0, -0.55, Z + 1.3],                        // roof
    [Box(0.08, 1.4, 3.2), -1.45, -1.6, Z + 1.6], [Box(0.08, 1.4, 3.2), 1.45, -1.6, Z + 1.6],
    [Box(2.9, 0.06, 3.4), 0, -2.6, Z + 1.6], [Box(2.6, 0.6, 0.1), 0, -2.3, Z + 0.45],   // floor, under the panel
  ]), shell);
  // Panel faces: main panel and overhead (lettering glows), pedestal with four throttles.
  const pt = panelTex(), ot = overheadTex();
  const ip = add(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshStandardMaterial({ color: 0x777777, map: pt, emissiveMap: pt,
    emissive: new THREE.Color(1.1, 1.1, 1.1), roughness: 0.5 }));
  ip.position.set(0, -1.95, Z + 0.4); ip.rotation.x = -0.15;
  const ov = add(new THREE.PlaneGeometry(1.0, 0.5), new THREE.MeshStandardMaterial({ color: 0x777777, map: ot, emissiveMap: ot,
    emissive: new THREE.Color(0.8, 0.6, 0.5), roughness: 0.6 }));
  ov.position.set(0, -0.72, Z + 0.95); ov.rotation.x = Math.PI / 2 + 0.35;
  const ped = [[Box(0.42, 0.3, 0.9), 0, -2.2, Z + 1.0]];
  for (let i = 0; i < 4; i++) ped.push([new THREE.CylinderGeometry(0.012, 0.012, 0.2, 6), -0.09 + i * 0.06, -1.98, Z + 0.9, -0.5],
    [Box(0.045, 0.03, 0.06, 1), -0.09 + i * 0.06, -1.9, Z + 0.86]);
  add(bake(ped), dark);

  // Seats and pilots from behind: seat backs and headrests, shoulders, heads with headsets (one draw each).
  const seats = [], crew = [];
  for (const s of [-1, 1]) {
    const x = s * 0.58, z = Z + 1.45;
    seats.push([Box(0.55, 0.75, 0.12), x, -2.15, z], [Box(0.32, 0.2, 0.1), x, -1.72, z - 0.02]);
    crew.push([new THREE.CapsuleGeometry(0.17, 0.32, 4, 12), x, -1.88, z - 0.17, 0, 0, Math.PI / 2],
      [new THREE.SphereGeometry(0.1, 16, 12).scale(1, 1.12, 1.05), x, -1.53, z - 0.2],
      [new THREE.TorusGeometry(0.112, 0.018, 8, 20, Math.PI), x, -1.53, z - 0.2, 0, Math.PI / 2, 0],
      [new THREE.CylinderGeometry(0.035, 0.035, 0.03, 12), x - 0.11, -1.55, z - 0.2, 0, 0, Math.PI / 2],
      [new THREE.CylinderGeometry(0.035, 0.035, 0.03, 12), x + 0.11, -1.55, z - 0.2, 0, 0, Math.PI / 2]);
  }
  add(bake(seats), dark); add(bake(crew), suit);

  // The flood: dim red, overhead between the seats. Third and last live light.
  const flood = new THREE.PointLight(0xff4030, 2.2, 3.5, 1.4);
  flood.position.set(0, -0.8, Z + 1.3); root.add(flood);
  ctx.benchTargets.cockpit = { object: root, label: 'Cockpit hidden' };
  return {};
}
