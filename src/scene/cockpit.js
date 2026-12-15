// Tanker cockpit (Claude, Stage 2 step 2, beat 1; built to the owner-approved Meshy reference still,
// project files meshy-stills/interiors/cockpit-ref.jpg): the night rendezvous seen from the jump seat behind the
// two pilots (backs of seats, headsets and shoulders only; no faces). Dark on purpose: a dim red flood, the glow
// of the 2009 Pacer CRAG flat-panel displays and standby gauges, the overhead panel's edge-lit lettering. Through
// the windscreen: the night sky, the receivers' lights (world). Built in the tanker's frame, drawn only in the
// cockpit view. Cost: 9 draws, ~12k triangles, 1 live light (the flood: the scene's third and last).
import * as THREE from 'three';
import { bake, Box, canvasTex, viewGate } from './util.js';

export const EYE = { x: 0.1, y: -1.0, z: -29.5, yaw: 0, pitch: -0.2 };   // jump seat, just behind and between

// Main instrument panel (2048 x 640 = 2.4 x 0.75 m): each pilot a primary flight display over a nav display ringed
// by round standby gauges; in the middle the 2 x 2 engine and fuel pages. Green and amber on black.
function panelTex() {
  return canvasTex(2048, 640, (g, W, H) => {
    g.fillStyle = '#2b2e31'; g.fillRect(0, 0, W, H);
    const scr = (x, y, w, h, kind) => {
      g.fillStyle = '#141618'; g.fillRect(x - 10, y - 10, w + 20, h + 20);
      g.fillStyle = '#020403'; g.fillRect(x, y, w, h);
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      if (kind === 'pfd') {
        g.fillStyle = '#123e72'; g.fillRect(x, y, w, h * 0.5); g.fillStyle = '#6a4418'; g.fillRect(x, y + h * 0.5, w, h);
        g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y + h * 0.5); g.lineTo(x + w, y + h * 0.5); g.stroke();
        g.strokeStyle = '#ffd040'; g.lineWidth = 7; g.beginPath(); g.moveTo(x + w * 0.28, y + h * 0.52); g.lineTo(x + w * 0.44, y + h * 0.52);
        g.moveTo(x + w * 0.56, y + h * 0.52); g.lineTo(x + w * 0.72, y + h * 0.52); g.stroke();
      } else if (kind === 'nd') {
        g.strokeStyle = '#2aff7a'; g.lineWidth = 3;
        for (let r = 1; r < 4; r++) { g.beginPath(); g.arc(x + w / 2, y + h * 0.95, r * h * 0.28, Math.PI, 2 * Math.PI); g.stroke(); }
        g.strokeStyle = '#ff40ff'; g.beginPath(); g.moveTo(x + w / 2, y + h * 0.95); g.lineTo(x + w * 0.6, y + h * 0.1); g.stroke();
        g.fillStyle = '#40e0ff'; g.fillRect(x + w * 0.44, y + h * 0.45, 10, 10);
      } else {
        g.strokeStyle = '#2aff7a'; g.lineWidth = 3;
        for (let i = 0; i < 4; i++) { const cx = x + w * (0.15 + i * 0.23), cy = y + h * 0.35; g.beginPath(); g.arc(cx, cy, w * 0.08, Math.PI * 0.8, Math.PI * 2.2); g.stroke(); }
        g.fillStyle = kind === 'fuel' ? '#ffd040' : '#2aff7a';
        for (let i = 0; i < 6; i++) g.fillRect(x + 14 + i * (w - 28) / 6, y + h * 0.62, (w - 60) / 6, h * 0.08 + (i % 3) * 8);
      }
      g.restore();
    };
    const gauge = (x, y, r) => {
      g.fillStyle = '#121416'; g.beginPath(); g.arc(x, y, r + 8, 0, 7); g.fill();
      g.fillStyle = '#030404'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      g.strokeStyle = '#d8d2c0'; g.lineWidth = 2;
      for (let a = 0; a < 6.2; a += 0.52) { g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78); g.lineTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92); g.stroke(); }
      g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); const a = Math.random() * 6.28; g.lineTo(x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75); g.stroke();
    };
    for (const [ox, flip] of [[130, 1], [1918, -1]]) {
      scr(ox + flip * 120 - 110, 70, 220, 200, 'pfd'); scr(ox + flip * 120 - 110, 330, 220, 200, 'nd');
      for (const [dx, dy] of [[-70, 120], [-70, 260], [-70, 420], [330, 120], [330, 260], [330, 420]]) gauge(ox + flip * dx, 70 + dy, 42);
    }
    scr(760, 60, 250, 230, 'eng'); scr(1040, 60, 250, 230, 'eng'); scr(760, 330, 250, 230, 'fuel'); scr(1040, 330, 250, 230, 'eng');
    gauge(700, 140, 34); gauge(1350, 140, 34); gauge(700, 420, 34); gauge(1350, 420, 34);
  });
}

// Overhead panel (1024 x 1024 = 0.9 x 0.9 m): light grey with rows of toggles, knobs, small lamps; edge-lit labels.
function overheadTex() {
  return canvasTex(1024, 1024, (g, W, H) => {
    g.fillStyle = '#5a5e62'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#2a2c2e'; g.lineWidth = 4;
    for (let y = 0; y < H; y += 170) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    for (let x = 0; x < W; x += 256) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    g.fillStyle = '#26282a'; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    for (let b = 0; b < 24; b++) {   // sub-panels
      const x = (b % 4) * 256 + 8, y = Math.floor(b / 4) * 170 + 8;
      g.fillStyle = b % 5 === 2 ? '#3a3e42' : '#33363a'; g.fillRect(x, y, 240, 154);
      for (let k = 0; k < 6; k++) {
        const cx = x + 30 + (k % 3) * 80, cy = y + 45 + Math.floor(k / 3) * 70;
        if ((b + k) % 4 === 0) { g.fillStyle = '#111'; g.beginPath(); g.arc(cx, cy, 16, 0, 7); g.fill(); g.fillStyle = '#ccc'; g.fillRect(cx - 2, cy - 16, 4, 12); }
        else { g.fillStyle = '#d8d8d8'; g.fillRect(cx - 4, cy - 18, 8, 22); g.fillStyle = '#888'; g.beginPath(); g.arc(cx, cy + 6, 9, 0, 7); g.fill(); }
        if ((b * 7 + k) % 9 === 0) { g.fillStyle = ['#ff3020', '#30ff60', '#ffb020'][k % 3]; g.fillRect(cx + 18, cy - 14, 16, 10); }
      }
      g.fillStyle = '#ff8a68'; g.font = 'bold 13px monospace'; g.textAlign = 'center';
      g.fillText(['FUEL', 'HYD', 'ELEC', 'BLEED', 'ANTI-ICE', 'LIGHTS', 'PRESS', 'ENG START'][b % 8], x + 120, y + 148);
    }
  });
}

// Glareshield strip: autopilot / flight director controller with small digit windows.
function mcpTex() {
  return canvasTex(1024, 128, (g, W, H) => {
    g.fillStyle = '#2b2e31'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 8; i++) {
      const x = 60 + i * 120;
      g.fillStyle = '#050505'; g.fillRect(x, 24, 70, 30);
      g.fillStyle = '#ffb040'; g.font = 'bold 22px monospace'; g.fillText(['250', '273', 'FL250', '0', '128', 'NAV', 'ALT', 'HDG'][i], x + 6, 47);
      g.fillStyle = '#16181a'; g.beginPath(); g.arc(x + 35, 90, 16, 0, 7); g.fill();
      g.fillStyle = '#ddd'; g.fillRect(x + 90, 70, 18, 14);
    }
  });
}

export function create(ctx) {
  const root = new THREE.Group();
  ctx.plane.add(root);
  const shell = new THREE.MeshStandardMaterial({ color: 0x4c5054, roughness: 0.75, metalness: 0.15 });   // grey 1950s-Boeing frames
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.6, metalness: 0.3 });
  const suit = new THREE.MeshStandardMaterial({ color: 0x3a3e2e, roughness: 1 });                       // sage flight suits
  const hair = new THREE.MeshStandardMaterial({ color: 0x1e1610, roughness: 0.9 });
  const cups = new THREE.MeshStandardMaterial({ color: 0x9a9c9e, roughness: 0.5, metalness: 0.2 });   // headset ear cups
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); root.add(m); return m; };
  const Z = -32.3;   // instrument panel plane

  // Shell: glareshield, windscreen posts (707-style: six panes, eyebrow windows above), roof, side walls, floor.
  const posts = [];
  for (const [x, ry] of [[0, 0], [-0.62, 0.25], [0.62, -0.25], [-1.12, 0.7], [1.12, -0.7]]) posts.push([Box(0.09, 0.62, 0.1), x, -1.18, Z - 0.3 + Math.abs(x) * 0.35, 0.3, ry]);
  add(bake([
    [Box(2.7, 0.2, 0.55), 0, -1.6, Z + 0.02],                        // glareshield
    ...posts,
    [Box(3.0, 0.12, 0.25), 0, -0.84, Z - 0.05, 0.3],                 // header between windscreen and eyebrow windows
    [Box(3.0, 0.08, 2.8), 0, -0.48, Z + 1.3],                        // roof
    [Box(0.08, 1.5, 3.2), -1.45, -1.6, Z + 1.6], [Box(0.08, 1.5, 3.2), 1.45, -1.6, Z + 1.6],
    [Box(2.9, 0.06, 3.4), 0, -2.6, Z + 1.6], [Box(2.6, 0.6, 0.1), 0, -2.35, Z + 0.45],
  ]), shell);

  // Faces: main panel, overhead (hangs from the roof down towards the centre post), glareshield controller.
  const face = (tex, w, h, glow) => add(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: 0x888888, map: tex,
    emissiveMap: tex, emissive: new THREE.Color(glow, glow, glow), roughness: 0.55 }));
  const ip = face(panelTex(), 2.4, 0.75, 1.0); ip.position.set(0, -2.02, Z + 0.32); ip.rotation.x = -0.12;
  const ov = face(overheadTex(), 1.0, 1.1, 0.55); ov.position.set(0, -0.68, Z + 0.55); ov.rotation.x = 1.0;   // faces down and back at the crew
  const mcp = face(mcpTex(), 1.2, 0.15, 0.9); mcp.position.set(0, -1.52, Z + 0.3); mcp.rotation.x = -0.35;

  // Centre pedestal: two keypad computers with green screens, four throttles with big knobs.
  const ped = [[Box(0.5, 0.34, 1.0), 0, -2.25, Z + 1.0]];
  for (let i = 0; i < 4; i++) ped.push([new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), -0.09 + i * 0.06, -1.98, Z + 0.95, -0.5],
    [Box(0.05, 0.035, 0.07, 1), -0.09 + i * 0.06, -1.89, Z + 0.9]);
  for (const x of [-0.14, 0.14]) ped.push([Box(0.2, 0.03, 0.24, 1), x, -2.07, Z + 0.62, -0.25]);
  add(bake(ped), dark);
  const cdu = add(bake([[new THREE.PlaneGeometry(0.12, 0.07), -0.14, -2.05, Z + 0.58, -Math.PI / 2 + 0.25], [new THREE.PlaneGeometry(0.12, 0.07), 0.14, -2.05, Z + 0.58, -Math.PI / 2 + 0.25]]),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.15, 1.1, 0.35) }));
  void cdu;

  // Seats and pilots from behind (no faces): high seat backs, sage flight suits, dark hair, grey headsets.
  const seats = [], body = [], heads = [], sets = [];
  for (const s of [-1, 1]) {
    const x = s * 0.6, z = Z + 1.5;
    seats.push([Box(0.56, 0.8, 0.14), x, -2.12, z], [Box(0.36, 0.22, 0.12), x, -1.66, z]);
    body.push([new THREE.CapsuleGeometry(0.19, 0.34, 4, 12), x, -1.86, z - 0.19, 0, 0, Math.PI / 2],
      [new THREE.CylinderGeometry(0.06, 0.07, 0.12, 10), x, -1.66, z - 0.2]);
    heads.push([new THREE.SphereGeometry(0.1, 16, 12).scale(1, 1.15, 1.08), x, -1.5, z - 0.21]);
    sets.push([new THREE.TorusGeometry(0.115, 0.014, 8, 20, Math.PI), x, -1.5, z - 0.21, 0, Math.PI / 2, 0],
      [new THREE.CylinderGeometry(0.048, 0.048, 0.04, 14), x - 0.115, -1.53, z - 0.21, 0, 0, Math.PI / 2],
      [new THREE.CylinderGeometry(0.048, 0.048, 0.04, 14), x + 0.115, -1.53, z - 0.21, 0, 0, Math.PI / 2]);
  }
  add(bake(seats), dark); add(bake(body), suit); add(bake(heads), hair); add(bake(sets), cups);

  // The flood: dim red, overhead between the seats. Third and last live light.
  const flood = new THREE.PointLight(0xff4030, 3, 3.8, 1.3);
  flood.position.set(0, -0.85, Z + 1.4); root.add(flood);
  ctx.benchTargets.cockpit = { object: root, label: 'Cockpit hidden' };
  const gate = viewGate(ctx, 'cockpit', root);
  return { update() { gate(); } };
}
