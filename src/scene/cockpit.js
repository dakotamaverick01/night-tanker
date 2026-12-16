// Tanker cockpit (beat 1), from the jump seat behind the two pilots (backs only, no faces), built to the Meshy
// reference still (project files meshy-stills/interiors/cockpit-ref.jpg). Dark: red flood, Pacer CRAG displays,
// edge-lit overhead. Tanker's frame, cockpit view only. Cost: 9 draws, ~12k tris, 1 live light (the flood).
import * as THREE from 'three';
import { bake, Box, canvasTex, viewGate, worldMap, skinTex } from './util.js';
import { quiltTex } from './pod-tex.js';
import { addAftCabin } from './cockpit-aft.js';
import { loadPerson } from './people.js';

// The pilots' fake light: rim of warm red from the dome lights above, green spill from the panel below and ahead,
// cool moonlight from the windscreen on edges facing forward. Adds emission, costs no lights.
function pilotLit(mat) {
  mat.color.setHex(0x343434);   // round 3: darker, so they read as silhouettes with lit edges (frame 5)
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      vec3 Nw = normalize(normal); vec3 Vw = normalize(vViewPosition);
      float rim = pow(1.0 - abs(dot(Nw, Vw)), 2.5);
      vec3 upV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), fwV = normalize((viewMatrix * vec4(0.0, 0.0, -1.0, 0.0)).xyz);
      float up = max(dot(Nw, upV), 0.0), fw = max(dot(Nw, fwV), 0.0), dn = max(-dot(Nw, upV), 0.0);
      totalEmissiveRadiance += diffuseColor.rgb * (vec3(1.4, 0.25, 0.14) * (0.06 + 0.9 * rim) * (0.3 + up)
        + vec3(0.25, 1.0, 0.45) * (0.05 + 0.2 * fw) + vec3(0.3, 0.45, 0.8) * rim * fw * 0.4);`);
  };
  return mat;
}

export const EYE = { x: 0.1, y: -1.0, z: -29.5, yaw: 0, pitch: -0.2 };   // jump seat, just behind and between

// Main instrument panel (2048 x 640 = 2.4 x 0.75 m): near-black surround so only the small PFD/ND/engine displays
// and standby gauge ticks glow in the dark cockpit.
function panelTex() {
  return canvasTex(2048, 640, (g, W, H) => {
    g.fillStyle = '#090a0c'; g.fillRect(0, 0, W, H);
    const scr = (x, y, w, h, kind) => {
      g.fillStyle = '#050607'; g.fillRect(x - 10, y - 10, w + 20, h + 20);
      g.fillStyle = '#020303'; g.fillRect(x, y, w, h);
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      if (kind === 'pfd') {
        g.fillStyle = '#0e4a7a'; g.fillRect(x, y, w, h * 0.5); g.fillStyle = '#4e3010'; g.fillRect(x, y + h * 0.5, w, h);
        g.strokeStyle = '#d8e8f8'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y + h * 0.5); g.lineTo(x + w, y + h * 0.5); g.stroke();
        g.strokeStyle = '#ffb830'; g.lineWidth = 6; g.beginPath(); g.moveTo(x + w * 0.28, y + h * 0.52); g.lineTo(x + w * 0.44, y + h * 0.52);
        g.moveTo(x + w * 0.56, y + h * 0.52); g.lineTo(x + w * 0.72, y + h * 0.52); g.stroke();
      } else if (kind === 'nd') {
        g.strokeStyle = '#20d878'; g.lineWidth = 3;
        for (let r = 1; r < 4; r++) { g.beginPath(); g.arc(x + w / 2, y + h * 0.95, r * h * 0.28, Math.PI, 2 * Math.PI); g.stroke(); }
        g.strokeStyle = '#c838d8'; g.beginPath(); g.moveTo(x + w / 2, y + h * 0.95); g.lineTo(x + w * 0.6, y + h * 0.1); g.stroke();
        g.fillStyle = '#38d8f8'; g.fillRect(x + w * 0.44, y + h * 0.45, 9, 9);
      } else {
        g.strokeStyle = '#20cc6e'; g.lineWidth = 3;
        for (let i = 0; i < 4; i++) { const cx = x + w * (0.15 + i * 0.23), cy = y + h * 0.35; g.beginPath(); g.arc(cx, cy, w * 0.08, Math.PI * 0.8, Math.PI * 2.2); g.stroke(); }
        g.fillStyle = kind === 'fuel' ? '#e8a828' : '#20cc6e';
        for (let i = 0; i < 6; i++) g.fillRect(x + 14 + i * (w - 28) / 6, y + h * 0.62, (w - 60) / 6, h * 0.07 + (i % 3) * 7);
      }
      g.restore();
    };
    const gauge = (x, y, r) => {
      g.fillStyle = '#060708'; g.beginPath(); g.arc(x, y, r + 8, 0, 7); g.fill();
      g.fillStyle = '#071a0e';   // Stage A: green-lit faces
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      g.strokeStyle = '#6cf0a0'; g.lineWidth = 2.5;
      for (let a = 0; a < 6.2; a += 0.52) { g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78); g.lineTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92); g.stroke(); }
      g.lineWidth = 3.5; g.beginPath(); g.moveTo(x, y); const a = Math.random() * 6.28; g.lineTo(x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75); g.stroke();
    };
    for (const [ox, flip] of [[130, 1], [1918, -1]]) {
      scr(ox + flip * 120 - 110, 70, 220, 200, 'pfd'); scr(ox + flip * 120 - 110, 330, 220, 200, 'nd');
      for (const [dx, dy] of [[-70, 120], [-70, 260], [-70, 420], [330, 120], [330, 260], [330, 420]]) gauge(ox + flip * dx, 70 + dy, 42);
    }
    scr(760, 60, 250, 230, 'eng'); scr(1040, 60, 250, 230, 'eng'); scr(760, 330, 250, 230, 'fuel'); scr(1040, 330, 250, 230, 'eng');
    gauge(700, 140, 34); gauge(1350, 140, 34); gauge(700, 420, 34); gauge(1350, 420, 34);
    for (let i = 0; i < 4; i++) gauge(790 + i * 156, 600, 30);   // Stage A: standby engine gauges under the screens
    // Round 3 (frame 5): the panel packed with lit round gauges in tiers, and annunciator strips, as in the frame
    for (const [x0, x1] of [[520, 690], [1360, 1530]]) for (let y = 70; y < 600; y += 92) for (let x = x0; x <= x1; x += 85) gauge(x, y, 32);
    for (const x of [40, 2008]) for (let y = 90; y < 600; y += 90) gauge(x, y, 30);
    for (let i = 0; i < 18; i++) { g.fillStyle = ['#1e7a40', '#8a6a18', '#1e7a40', '#7a1e18'][i % 4]; g.fillRect(560 + i * 52, 18, 40, 14); }
  });
}

// Overhead panel (1024 x 1024 = 0.9 x 0.9 m): dark slate with faint edge-lit labels and a few tiny lamps.
function overheadTex() {
  return canvasTex(1024, 1024, (g, W, H) => {
    g.fillStyle = '#08090b'; g.fillRect(0, 0, W, H);
    for (let b = 0; b < 24; b++) {   // sub-panels
      const x = (b % 4) * 256 + 8, y = Math.floor(b / 4) * 170 + 8;
      g.fillStyle = b % 5 === 2 ? '#111316' : '#0d0f12'; g.fillRect(x, y, 240, 154);
      g.strokeStyle = '#1b1e22'; g.lineWidth = 2; g.strokeRect(x, y, 240, 154);
      for (let k = 0; k < 6; k++) {
        const cx = x + 30 + (k % 3) * 80, cy = y + 45 + Math.floor(k / 3) * 70;
        if ((b + k) % 4 === 0) { g.fillStyle = '#050607'; g.beginPath(); g.arc(cx, cy, 14, 0, 7); g.fill(); g.fillStyle = '#4a4e52'; g.fillRect(cx - 2, cy - 14, 4, 10); }
        else { g.fillStyle = '#3c4044'; g.fillRect(cx - 3, cy - 15, 6, 18); g.fillStyle = '#24272b'; g.beginPath(); g.arc(cx, cy + 6, 8, 0, 7); g.fill(); }
        if ((b * 7 + k) % 3 === 0) { g.fillStyle = ['#ff3820', '#28e070', '#28e070', '#ffa828'][(b + k) % 4]; g.fillRect(cx + 18, cy - 12, 15, 10); }   // round 3: more lamps lit
      }
      g.fillStyle = '#c86850'; g.font = 'bold 12px monospace'; g.textAlign = 'center';
      g.fillText(['FUEL', 'HYD', 'ELEC', 'BLEED', 'ANTI-ICE', 'LIGHTS', 'PRESS', 'ENG START'][b % 8], x + 120, y + 146);
    }
  });
}

// Centre pedestal top: radio heads with green digit windows, trim wheels, throttle slots.
function pedTex() {
  return canvasTex(256, 512, (g, W, H) => {
    g.fillStyle = '#0a0b0d'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 6; i++) {
      const y = 200 + i * 50;
      g.fillStyle = '#111316'; g.fillRect(8, y, W - 16, 44); g.strokeStyle = '#1e2126'; g.strokeRect(8, y, W - 16, 44);
      g.fillStyle = '#020303'; g.fillRect(24, y + 8, 80, 18); g.fillRect(140, y + 8, 80, 18);
      g.fillStyle = '#38f088'; g.font = 'bold 15px monospace'; g.fillText((118 + i * 3.25).toFixed(2), 28, y + 23); g.fillText((121 + i * 1.5).toFixed(2), 144, y + 23);
      g.fillStyle = '#3a3e42'; g.beginPath(); g.arc(122, y + 34, 7, 0, 7); g.fill();
    }
    g.fillStyle = '#040505'; for (let i = 0; i < 4; i++) g.fillRect(36 + i * 52, 20, 14, 160);   // throttle slots
    g.fillStyle = '#1e7a40'; for (let i = 0; i < 4; i++) g.fillRect(30 + i * 52, 186, 26, 6);
  });
}

// Glareshield strip: autopilot / flight director controller with small amber digit windows.
function mcpTex() {
  return canvasTex(1024, 128, (g, W, H) => {
    g.fillStyle = '#08090b'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 8; i++) {
      const x = 60 + i * 120;
      g.fillStyle = '#020203'; g.fillRect(x, 24, 70, 30);
      g.fillStyle = '#f0a030'; g.font = 'bold 21px monospace'; g.fillText(['250', '273', 'FL250', '0', '128', 'NAV', 'ALT', 'HDG'][i], x + 6, 46);
      g.fillStyle = '#0c0e10'; g.beginPath(); g.arc(x + 35, 90, 14, 0, 7); g.fill();
      g.fillStyle = '#484c50'; g.fillRect(x + 90, 70, 16, 12);
    }
  });
}

export function create(ctx) {
  const root = new THREE.Group();
  ctx.plane.add(root);
  const shell = worldMap(new THREE.MeshStandardMaterial({ color: 0x202226, map: skinTex(), roughness: 0.85, metalness: 0.12 }), 0.9);
  const dark = worldMap(new THREE.MeshStandardMaterial({ color: 0x2c2a26, map: quiltTex(), roughness: 0.8, metalness: 0.1 }), 3.5);   // Stage A: a touch lighter so the flood models the pilots' backs
  // Fake cool moonlight rim on faces angled toward the windscreen (no new live light).
  const moonRim = new THREE.MeshStandardMaterial({ color: 0x2c3c50, emissive: 0x1c2c42, emissiveIntensity: 0.72, roughness: 0.55, metalness: 0.2 });
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); root.add(m); return m; };
  const Z = -32.3;   // instrument panel plane

  // Shell: glareshield, windscreen posts (707-style), header, roof, full-height side walls, floor, front closure.
  const posts = [];
  const rims = [[Box(2.68, 0.024, 0.06, 1), 0, -1.495, Z - 0.19]];   // glareshield front lip catching moonlight
  for (const [x, ry] of [[0, 0], [-0.62, 0.25], [0.62, -0.25], [-1.12, 0.7], [1.12, -0.7]]) {
    const pz = Z - 0.3 + Math.abs(x) * 0.35;
    posts.push([Box(0.085, 0.9, 0.1), x, -1.06, pz, 0.3, ry]);   // Stage A round 2: taller windscreen (frame 5)
    rims.push([Box(0.018, 0.88, 0.025, 1), x, -1.06, pz + 0.052, 0.3, ry]);
  }
  rims.push([Box(2.74, 0.025, 0.03, 1), 0, -0.64, Z + 0.06, 0.3]);   // windscreen header lower edge
  const shellParts = [
    [Box(2.76, 0.2, 0.56), 0, -1.6, Z + 0.02],                        // glareshield
    ...posts,
    [Box(2.84, 0.24, 0.28), 0, -0.52, Z + 0.03, 0.3],                 // header above windscreen
    [Box(2.86, 0.08, 2.2), 0, -0.36, Z + 1.05],                       // forward roof
    // Round 3 (frame 5): side windows either side, the painted range showing through them.
    ...[-1, 1].flatMap((sd) => [
      [Box(0.08, 1.12, 2.2), sd * 1.36, -2.1, Z + 1.05],              // wall below the window
      [Box(0.08, 0.42, 2.2), sd * 1.36, -0.53, Z + 1.05],             // above it, up to the roof (owner's run: slit at the corner)
      [Box(0.08, 0.82, 0.6), sd * 1.36, -1.13, Z + 1.85],             // aft of it
      [Box(0.1, 0.82, 0.09), sd * 1.36, -1.13, Z + 0.85],             // the post between the two panes
    ]),
    ...[-1, 1].flatMap((sd) => [   // owner's run: real side-window frames (sill, header, front/aft edges, centre post)
      [Box(0.07, 0.06, 1.7), sd * 1.3, -1.52, Z + 0.75], [Box(0.07, 0.06, 1.7), sd * 1.3, -0.76, Z + 0.75],
      [Box(0.07, 0.82, 0.06), sd * 1.3, -1.14, Z - 0.06], [Box(0.07, 0.82, 0.06), sd * 1.3, -1.14, Z + 1.56], [Box(0.06, 0.82, 0.12), sd * 1.3, -1.14, Z + 0.85]]),
    [Box(2.86, 0.08, 2.4), 0, -2.62, Z + 1.05],                       // forward floor
    [Box(2.78, 1.08, 0.12), 0, -2.14, Z + 0.04],                      // closed nose bulkhead under glareshield
  ];

  // Faces: main panel, overhead, glareshield controller — emissives halved so displays glow in the dark.
  const face = (tex, w, h, glow, tint = [1, 1, 1]) => add(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: 0x606468, map: tex,
    emissiveMap: tex, emissive: new THREE.Color(glow * tint[0], glow * tint[1], glow * tint[2]), roughness: 0.6 }));
  const ip = face(panelTex(), 2.4, 0.75, 1.5, [0.8, 1.2, 0.9]); ip.position.set(0, -2.02, Z + 0.32); ip.rotation.x = -0.12;   // Stage A (frame 5): green-lit; round 3: brighter
  const ov = face(overheadTex(), 1.0, 1.1, 1.0); ov.position.set(0, -0.46, Z + 0.75); ov.rotation.x = 1.15;
  const mcp = face(mcpTex(), 1.2, 0.15, 0.42); mcp.position.set(0, -1.52, Z + 0.3); mcp.rotation.x = -0.35;

  // Round 3 (frame 5): depth. Wing panels angled in toward each pilot either side of the main panel, a lit
  // radio/throttle face on the centre pedestal, and the glareshield's lower lip shading the panel top.
  for (const sd of [-1, 1]) {
    const wp = face(panelTex(), 0.9, 0.62, 1.2, [0.8, 1.2, 0.9]); wp.position.set(sd * 1.42, -1.98, Z + 0.62); wp.rotation.set(-0.1, -sd * 0.75, 0);
  }
  const ped = face(pedTex(), 0.46, 0.9, 1.3, [0.9, 1.1, 0.9]); ped.position.set(0, -2.07, Z + 1.0); ped.rotation.x = -Math.PI / 2 + 0.12;
  // Centre pedestal, seats, and pilot body/head/headset silhouettes merged into one dark draw.
  const darkParts = [[Box(0.5, 0.34, 1.0), 0, -2.25, Z + 1.0]];
  for (let i = 0; i < 4; i++) darkParts.push([new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), -0.09 + i * 0.06, -1.98, Z + 0.95, -0.5],
    [Box(0.05, 0.035, 0.07, 1), -0.09 + i * 0.06, -1.89, Z + 0.9]);
  for (const x of [-0.14, 0.14]) darkParts.push([Box(0.2, 0.03, 0.24, 1), x, -2.07, Z + 0.62, -0.25]);
  add(bake([[new THREE.PlaneGeometry(0.11, 0.06), -0.14, -2.05, Z + 0.58, -Math.PI / 2 + 0.25], [new THREE.PlaneGeometry(0.11, 0.06), 0.14, -2.05, Z + 0.58, -Math.PI / 2 + 0.25]]),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.06, 0.45, 0.14) }));

  // Seats (backs low enough to show the pilots' shoulders) and the two pilots: sculpted figures (tools/people.py,
  // olive flight suits and jackets, headsets with boom mics; no faces, seen from behind). The right-seat pilot's
  // right hand is on the throttles. Lit by the red flood and dome lights, a green spill from the panel and a cool
  // moon rim from the windscreen, faked in their material (people.js wrap, below).
  for (const s of [-1, 1]) {
    const x = s * 0.56, z = Z + 1.62;
    darkParts.push([Box(0.56, 0.62, 0.12), x, -1.95, z + 0.2], [Box(0.5, 0.12, 0.5), x, -2.27, z - 0.05], [Box(0.06, 0.3, 0.5), x - s * 0.3, -2.1, z - 0.05]);
    const fig = new THREE.Group(); fig.position.set(x, -2.07, z); root.add(fig);
    loadPerson(ctx, s > 0 ? 'pilot-throttle' : 'pilot', pilotLit).then((g) => fig.add(g)).catch(() => {});
  }
  // Close the cockpit behind the jump seat (aft bulkhead, doorway curtain, bunk, circuit-breaker panel).
  addAftCabin(root, Z, shellParts, darkParts);
  add(bake(shellParts), shell);
  add(bake(darkParts), dark);
  add(bake(rims), moonRim);

  // Two glowing red dome lights (no light), then the flood: faint red fill, shifted aft. Third and last live light.
  add(bake([[new THREE.SphereGeometry(0.075, 14, 8).scale(1, 0.5, 1), -0.52, -0.6, Z + 0.75], [new THREE.SphereGeometry(0.075, 14, 8).scale(1, 0.5, 1), 0.52, -0.6, Z + 0.75]]),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 0.08, 0.04) }));
  const flood = new THREE.PointLight(0xffa060, 3.5, 5.0, 1.2);
  flood.position.set(0, -0.85, Z + 2.1); root.add(flood);
  ctx.benchTargets.cockpit = { object: root, label: 'Cockpit hidden' };
  const gate = viewGate(ctx, 'cockpit', root);
  return { update() { gate(); } };
}
