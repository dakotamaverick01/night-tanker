// Aft cockpit cabin (NEON-004): closes the space behind the jump seat so looking over either shoulder shows a
// dark KC-135 cabin instead of open sky. Bulkhead with doorway and parted curtain, port crew bunk, starboard
// circuit-breaker panel with tiny dim lamps, ceiling ribs, and a faint red overhead nub. No live lights.
import * as THREE from 'three';
import { bake, Box, canvasTex } from './util.js';

// Circuit-breaker panel texture (512 x 512): dark slate matrix of breakers and a few tiny status lamps.
function cbTex() {
  return canvasTex(512, 512, (g, W, H) => {
    g.fillStyle = '#090a0c'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#181b1f'; g.lineWidth = 4;
    g.strokeRect(10, 10, W - 20, H - 20);
    g.fillStyle = '#14171a';
    for (let b = 0; b < 4; b++) {
      const x0 = 26 + (b % 2) * 236, y0 = 28 + Math.floor(b / 2) * 236;
      g.fillStyle = '#101215'; g.fillRect(x0, y0, 224, 220);
      g.strokeStyle = '#22262b'; g.lineWidth = 2; g.strokeRect(x0, y0, 224, 220);
      g.fillStyle = '#5a3a30'; g.font = 'bold 12px monospace'; g.textAlign = 'center';
      g.fillText(['DC BUS', 'AC ESS', 'FUEL / HYD', 'AVIONICS'][b], x0 + 112, y0 + 20);
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 6; c++) {
          const cx = x0 + 26 + c * 34, cy = y0 + 48 + r * 34;
          g.fillStyle = '#040506'; g.beginPath(); g.arc(cx, cy, 10, 0, 7); g.fill();
          const v = (b * 31 + r * 7 + c * 13) % 11;
          g.fillStyle = v === 0 ? '#5a5e64' : '#26292e';
          g.beginPath(); g.arc(cx, cy, 6, 0, 7); g.fill();
          if ((b === 1 && r === 2 && c === 4) || (b === 2 && r === 0 && c === 1) || (b === 3 && r === 4 && c === 2)) {
            g.fillStyle = b === 2 ? '#ffb038' : b === 1 ? '#ff4228' : '#35e87a';
            g.beginPath(); g.arc(cx + 12, cy - 11, 3.8, 0, 7); g.fill();
          }
        }
      }
    }
  });
}

// Append aft cabin geometry into the caller's shellParts/darkParts arrays to save draw calls. Adds 2 meshes: cb face + tiny lamps.
export function addAftCabin(root, Z, shellParts, darkParts) {
  const ZA = Z + 4.55;   // aft bulkhead plane (~1.75 m behind the eye at -29.5)
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); root.add(m); return m; };

  // Bulkhead, doorway recess, side-wall extensions, roof & floor extensions, overhead ribs.
  shellParts.push(
    [Box(2.86, 0.08, 2.5), 0, -0.36, ZA - 1.2],         // aft roof (owner's run: level with the forward roof and overlapping it, no seam)
    [Box(2.86, 0.08, 2.5), 0, -2.62, ZA - 1.2],         // aft floor (reaches the forward floor)
    [Box(0.08, 2.32, 2.5), -1.36, -1.5, ZA - 1.2],      // port aft wall (floor to roof, meets the forward wall)
    [Box(0.08, 2.32, 2.5), 1.36, -1.5, ZA - 1.2],       // starboard aft wall
    [Box(0.98, 2.32, 0.1), -0.87, -1.5, ZA],            // aft bulkhead port of doorway
    [Box(0.98, 2.32, 0.1), 0.87, -1.5, ZA],             // aft bulkhead starboard of doorway
    [Box(0.84, 0.44, 0.1), 0, -0.6, ZA],                // header above doorway (up to the roof)
    // Dark doorway recess tunnel so zero sky can ever leak through
    [Box(0.86, 1.92, 0.08), 0, -1.72, ZA + 0.48],       // tunnel back
    [Box(0.08, 1.92, 0.56), -0.41, -1.72, ZA + 0.24],   // tunnel port wall
    [Box(0.08, 1.92, 0.56), 0.41, -1.72, ZA + 0.24],    // tunnel stbd wall
    [Box(0.9, 0.08, 0.56), 0, -0.78, ZA + 0.24],        // tunnel ceiling
    [Box(0.9, 0.08, 0.6), 0, -2.62, ZA + 0.26],         // tunnel floor (owner's run: sky showed at the foot of the doorway)
    // Overhead transverse ribs for depth when looking up/back
    [Box(2.74, 0.09, 0.08), 0, -0.56, ZA - 1.15],
    [Box(2.74, 0.09, 0.08), 0, -0.56, ZA - 0.52],
    // Doorway vertical trim jambs
    [Box(0.06, 1.88, 0.14), -0.4, -1.7, ZA - 0.02],
    [Box(0.06, 1.88, 0.14), 0.4, -1.7, ZA - 0.02],
  );

  // Dark furnishings: parted doorway curtain, port crew bunk (lower + upper frame), starboard breaker housing.
  darkParts.push(
    // Parted blackout curtain hanging inside the cockpit doorway
    [Box(0.28, 1.82, 0.05, 2), -0.26, -1.72, ZA - 0.04, 0, 0.08, 0.03],
    [Box(0.26, 1.82, 0.05, 2), 0.26, -1.72, ZA - 0.04, 0, -0.08, -0.03],
    [Box(0.84, 0.05, 0.07, 1), 0, -0.82, ZA - 0.06],                        // curtain rod/valance
    // Port crew bunk (left shoulder): mattress, rolled blanket, steel edge rail, privacy curtain edge
    [Box(0.62, 0.14, 1.38, 1), -1.03, -1.88, ZA - 0.74],                    // lower bunk mattress
    [Box(0.62, 0.08, 1.38, 1), -1.03, -1.2, ZA - 0.74],                     // upper bunk tray
    [Box(0.56, 0.12, 0.34, 1), -1.03, -1.76, ZA - 0.22],                    // pillow silhouette
    [Box(0.03, 0.05, 1.38, 1), -0.72, -1.76, ZA - 0.74],                    // lower lip rail
    [Box(0.03, 0.05, 1.38, 1), -0.72, -1.12, ZA - 0.74],                    // upper lip rail
    [Box(0.05, 1.48, 0.05, 1), -0.72, -1.86, ZA - 1.42],                    // bunk corner post
    // Starboard circuit-breaker cabinet (right shoulder) along wall
    [Box(0.14, 1.05, 0.92, 1), 1.26, -1.42, ZA - 0.65],                     // wall breaker rack
    [Box(0.46, 0.62, 0.12, 1), 0.88, -1.38, ZA - 0.1],                      // aft bulkhead box
    // Overhead cabin dome light housing (dead dark housing, nub below)
    [new THREE.CylinderGeometry(0.09, 0.11, 0.05, 10), 0, -0.53, ZA - 0.82],
  );

  // Circuit-breaker face on the starboard aft wall (one merged plane keeps it 1 draw).
  const tex = cbTex();
  const cbMat = new THREE.MeshStandardMaterial({
    color: 0x303338, map: tex, emissiveMap: tex, emissive: new THREE.Color(0.55, 0.5, 0.48), roughness: 0.78,
  });
  const cbGeo = bake([
    [new THREE.PlaneGeometry(0.84, 0.92), 1.18, -1.42, ZA - 0.65, 0, -Math.PI / 2, 0],
    [new THREE.PlaneGeometry(0.4, 0.52), 0.88, -1.38, ZA - 0.17, 0, Math.PI, 0],
  ]);
  add(cbGeo, cbMat);

  // A few tiny dim lamps: faint red cabin dome nub overhead + tiny doorway exit marker & breaker dots.
  const lampGeo = bake([
    [new THREE.SphereGeometry(0.016, 6, 6), 0, -0.56, ZA - 0.82],
    [new THREE.BoxGeometry(0.01, 0.01, 0.01), 1.17, -1.16, ZA - 0.48],
    [new THREE.BoxGeometry(0.01, 0.01, 0.01), 1.17, -1.52, ZA - 0.82],
    [new THREE.BoxGeometry(0.01, 0.01, 0.01), 0.79, -1.22, ZA - 0.18],
    [new THREE.BoxGeometry(0.022, 0.01, 0.01), 0, -0.87, ZA - 0.09],
  ]);
  add(lampGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.85, 0.14, 0.08) }));
}
