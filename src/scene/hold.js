// Cargo hold (beat 2, Stage A round 2 to target frame 6): the walk aft from the cockpit to the boom pod.
// A long dark tube lit three ways, all faked in the materials except the flashlight: a cool blue moon fill from
// the small portholes, the red glow from the hatch down to the pod at the far end (it washes the last metres of
// walls, floor and ceiling), and the walker's red flashlight (hold-crew.js, the one live light).
// Quilted insulation in stitched diamonds, ribs, cable runs overhead, red canvas troop seats along both walls,
// netted cargo pallets on the right, the loadmaster asleep on the first one (hold-crew.js).
// Built in the tanker's frame, drawn only in the hold view. Cost: ~10 draws, ~25k triangles, 1 live light.
import * as THREE from 'three';
import { bake, Box, canvasTex, viewGate } from './util.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { addHoldCrew } from './hold-crew.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const Y0 = -3.3, R = 1.75, CY = -2.0, Z0 = -27, Z1 = -2;   // floor height, tube radius and centre, fore and aft ends
// Looking aft, the camera's right is -x: the cargo sits on the -x side, the folded-down seats on +x.
export const PALLETS = [[-0.66, -10.7, 0.95, 1.15, 2.2], [-0.66, -7.7, 0.95, 1.3, 2.4], [0.66, -19.5, 0.95, 1.1, 2.0]];   // x, z, w, h, l

function quiltTex() {   // stitched diamond quilting, pale grey-green
  return canvasTex(512, 512, (g, W, H) => {
    g.fillStyle = '#6d726c'; g.fillRect(0, 0, W, H);
    const n = 8, s = W / n;
    for (let j = -1; j <= n; j++) for (let i = -1; i <= n; i++) {
      const x = i * s + (j % 2 ? s / 2 : 0), y = j * s * 0.5;
      const gr = g.createRadialGradient(x, y - 4, 2, x, y, s * 0.55);
      gr.addColorStop(0, '#8a8f88'); gr.addColorStop(0.7, '#6a6f69'); gr.addColorStop(1, '#4a4e4a');
      g.fillStyle = gr; g.beginPath(); g.moveTo(x, y - s * 0.5); g.lineTo(x + s / 2, y); g.lineTo(x, y + s * 0.5); g.lineTo(x - s / 2, y); g.closePath(); g.fill();
    }
    g.strokeStyle = 'rgba(30,32,30,.4)'; g.lineWidth = 2;
    for (let k = -n; k <= 2 * n; k++) {
      g.beginPath(); g.moveTo(k * s / 2 * 2, 0); g.lineTo(k * s + H, H); g.stroke();
      g.beginPath(); g.moveTo(k * s, 0); g.lineTo(k * s - H, H); g.stroke();
    }
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`; g.fillRect(Math.random() * W, Math.random() * H, 6, 6); }
  });
}
function floorTex() {
  return canvasTex(512, 512, (g, W, H) => {
    g.fillStyle = '#3a3c3e'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.2})`; g.fillRect(Math.random() * W, Math.random() * H, 4, 4); }
    g.strokeStyle = '#1c1d1e'; g.lineWidth = 4; for (let y = 0; y < H; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }   // floor panels
    for (const x of [110, 402]) {   // roller tracks
      g.fillStyle = '#1a1b1c'; g.fillRect(x - 26, 0, 52, H);
      g.fillStyle = '#8a8e90'; g.fillRect(x - 28, 0, 4, H); g.fillRect(x + 24, 0, 4, H);
      for (let y = 8; y < H; y += 32) { g.fillStyle = '#5c6064'; g.fillRect(x - 18, y, 36, 12); }
    }
    for (let y = 40; y < H; y += 128) for (const x of [200, 312]) { g.fillStyle = '#7a7e80'; g.fillRect(x - 10, y, 20, 20); g.fillStyle = '#222'; g.fillRect(x - 5, y + 5, 10, 10); }   // tie-down rings
  });
}
function netTex() {   // cargo under a green webbing net: olive boxes and drums, square net with buckles
  return canvasTex(512, 512, (g, W, H) => {
    g.fillStyle = '#3e4034'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 22; i++) { g.fillStyle = ['#565a48', '#40423a', '#5c5a48', '#33352e', '#4a4c3e'][i % 5]; g.fillRect(Math.random() * W, Math.random() * H, 70 + Math.random() * 170, 50 + Math.random() * 130); }
    for (let i = 0; i < 9; i++) { g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3; g.strokeRect(Math.random() * W, Math.random() * H, 90 + Math.random() * 120, 70 + Math.random() * 100); }
    // Round 3 (frame 6): a real cargo net over it all: olive webbing in diamonds, lit edges, knots at the crossings.
    const web = (x0, y0, x1, y1) => {
      g.strokeStyle = 'rgba(10,12,8,.85)'; g.lineWidth = 9; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      g.strokeStyle = '#5f7444'; g.lineWidth = 5; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      g.strokeStyle = 'rgba(170,190,140,.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x0 - 1, y0 - 1); g.lineTo(x1 - 1, y1 - 1); g.stroke();
    };
    const S = 64;   // diamonds 64 px (the texture is ~1.1 m: ~14 cm mesh, like a real 463L pallet net)
    for (let k = -W; k <= 2 * W; k += S) { web(k, 0, k + H, H); web(k, 0, k - H, H); }
    for (let y = 0; y <= H; y += S / 2) for (let x = (y / (S / 2)) % 2 ? S / 2 : 0; x <= W; x += S) {
      g.fillStyle = '#1a1e14'; g.fillRect(x - 6, y - 6, 12, 12); g.fillStyle = '#7d8c5c'; g.fillRect(x - 4, y - 5, 7, 7); }
    g.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 60; i++) g.fillRect(Math.random() * W, Math.random() * H, 40, 40);
  });
}
function seatTex() {   // red canvas seat backs, sewn webbing straps
  return canvasTex(256, 256, (g, W, H) => {
    g.fillStyle = '#8c1d16'; g.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 64) { g.fillStyle = '#6a1410'; g.fillRect(x + 4, 0, 6, H); g.fillRect(x + 54, 0, 6, H); }
    g.fillStyle = '#5a110d'; for (let y = 30; y < H; y += 80) g.fillRect(0, y, W, 10);
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.15})`; g.fillRect(Math.random() * W, Math.random() * H, 3, 3); }
  });
}

// Fake lighting shared by the hold's surfaces: cool porthole fill (stronger up the walls) and the red hatch glow
// washing the aft end, added as emission so it costs no lights. Works in the hold's own coordinates.
export function holdLit(mat, cool = 0.35, red = 1) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHold;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHold = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.uniforms.uHoldInv = { value: HOLD_INV };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHold; uniform mat4 uHoldInv;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 hp = (uHoldInv * vec4(vHold, 1.0)).xyz;
        float up = clamp((hp.y - ${Y0.toFixed(2)}) / 3.0, 0.0, 1.0);
        float aft = exp(-max(${Z1.toFixed(1)} - hp.z, 0.0) / 2.2) + 0.08 * exp(-max(${Z1.toFixed(1)} - hp.z, 0.0) / 7.0);
        float low = 1.0 - 0.5 * up;
        totalEmissiveRadiance += diffuseColor.rgb * (vec3(0.30, 0.42, 0.58) * ${cool.toFixed(2)} * (0.4 + 1.8 * up * up)
          + vec3(1.6, 0.12, 0.06) * ${red.toFixed(2)} * aft * low);`);
  };
  return mat;
}
export const HOLD_INV = new THREE.Matrix4();

export function create(ctx) {
  const root = new THREE.Group();
  ctx.plane.add(root);
  const L = Z1 - Z0, quilt = quiltTex(), floor = floorTex(), net = netTex(), seat = seatTex();
  quilt.wrapS = quilt.wrapT = THREE.RepeatWrapping; quilt.repeat.set(6, L / 1.4);   // u runs around the tube, v along it
  floor.wrapS = floor.wrapT = THREE.RepeatWrapping; floor.repeat.set(1, L / 3);
  seat.wrapS = seat.wrapT = net.wrapS = net.wrapT = THREE.RepeatWrapping;
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); root.add(m); return m; };

  // Walls and ceiling: an open cylinder seen from inside, floor cut off.
  const a0 = Math.acos((Y0 - CY) / R);
  const wall = new THREE.CylinderGeometry(R, R, L, 64, 1, true, -a0 + Math.PI, 2 * a0);
  wall.rotateX(Math.PI / 2).translate(0, CY, (Z0 + Z1) / 2);
  add(wall, holdLit(new THREE.MeshStandardMaterial({ color: 0xa8b0b4, map: quilt, roughness: 1, side: THREE.BackSide }), 0.85));
  const fw = 2 * Math.sqrt(R * R - (Y0 - CY) ** 2);
  const fl = add(new THREE.PlaneGeometry(fw, L).rotateX(-Math.PI / 2), holdLit(new THREE.MeshStandardMaterial({ color: 0xc0c4c8, map: floor, roughness: 0.8, metalness: 0.2 }), 0.6));
  fl.position.set(0, Y0, (Z0 + Z1) / 2);

  // Ribs every 1.5 m, the ceiling duct, cable and pipe runs along both upper sides, both end bulkheads (one draw).
  const metal = holdLit(new THREE.MeshStandardMaterial({ color: 0x5c625e, roughness: 0.9, metalness: 0.1 }), 0.3);
  const ribs = [];
  for (let z = Z0 + 0.75; z < Z1; z += 1.5) ribs.push([new THREE.TorusGeometry(R - 0.03, 0.035, 5, 48, 2 * a0), 0, CY, z, 0, 0, -Math.PI / 2 - a0 + Math.PI]);
  ribs.push([Box(0.5, 0.2, L, 1), 0, CY + R - 0.16, (Z0 + Z1) / 2]);
  const run = (x, y, r) => ribs.push([new THREE.CylinderGeometry(r, r, L, 8).rotateX(Math.PI / 2), x, y, (Z0 + Z1) / 2]);
  for (const s of [-1, 1]) { run(s * 0.62, CY + 1.58, 0.05); run(s * 0.8, CY + 1.5, 0.025); run(s * 0.9, CY + 1.43, 0.018); run(s * 1.02, CY + 1.36, 0.03); run(s * 1.1, CY + 1.3, 0.015); }
  for (let z = Z0 + 2; z < Z1; z += 2.3) for (const s of [-1, 1]) ribs.push([Box(0.12, 0.18, 0.16, 1), s * 1.18, CY + 1.2, z]);   // junction boxes
  ribs.push([Box(3.6, 3.6, 0.1, 1), 0, CY, Z0]);
  ribs.push([Box(1.1, 3.6, 0.1, 1), -1.2, CY, Z1], [Box(1.1, 3.6, 0.1, 1), 1.2, CY, Z1], [Box(1.4, 2.2, 0.1, 1), 0, CY + 1.0, Z1]);   // aft bulkhead, low opening
  add(bake(ribs), metal);

  // Troop seats: red canvas backs on aluminium tube frames along both walls; the seat pans are folded down on the
  // left, up against the wall on the right (where the cargo is). Backs one draw, frames one draw.
  const backs = [], frames = [];
  for (const s of [-1, 1]) for (let z = Z0 + 1.2; z < Z1 - 0.8; z += 0.56) {
    if (s < 0 && z > -12 && z < -6.3) continue;   // cargo on the camera's right
    if (s > 0 && z > -20.7 && z < -18.3) continue;
    const x = s * 1.40, down = s > 0 && z > -18 && z < -4;
    backs.push([Box(0.34, 0.58, 0.03, 1).rotateY(Math.PI / 2), x, Y0 + 1.0, z, 0, 0, s * 0.12]);
    if (down) backs.push([Box(0.44, 0.03, 0.5, 1), x - s * 0.26, Y0 + 0.45, z]);
    else backs.push([Box(0.03, 0.42, 0.5, 1), x - s * 0.08, Y0 + 0.62, z, 0, 0, s * 0.1]);
    frames.push([new THREE.CylinderGeometry(0.015, 0.015, 1.1, 5), x - s * 0.02, Y0 + 0.75, z + 0.27]);
    if (down) frames.push([new THREE.CylinderGeometry(0.014, 0.014, 0.48, 5), x - s * 0.46, Y0 + 0.22, z + 0.27]);
  }
  for (const s of [-1, 1]) frames.push([new THREE.CylinderGeometry(0.02, 0.02, L, 6).rotateX(Math.PI / 2), s * 1.36, Y0 + 1.33, (Z0 + Z1) / 2], [new THREE.CylinderGeometry(0.018, 0.018, L, 6).rotateX(Math.PI / 2), s * 1.18, Y0 + 0.46, (Z0 + Z1) / 2]);
  const bk = bake(backs);
  add(bk, holdLit(new THREE.MeshStandardMaterial({ color: 0xffffff, map: seat, roughness: 1, emissive: 0x100100 }), 0.3, 1.2));
  add(bake(frames), holdLit(new THREE.MeshStandardMaterial({ color: 0x5a6064, roughness: 0.5, metalness: 0.5 }), 0.3));

  // Netted cargo pallets on their aluminium bases (one draw), strap ratchets on top.
  const pal = [];
  for (const [x, z, w, h, l] of PALLETS) {
    pal.push([Box(w, h, l, 3), x, Y0 + 0.08 + h / 2, z], [Box(w + 0.08, 0.08, l + 0.08, 1), x, Y0 + 0.04, z]);
    pal.push([Box(w * 0.9, 0.06, l * 0.9, 2), x, Y0 + 0.08 + h + 0.02, z]);   // the net bunched over the top
  }
  const pg = bake(pal); boxUV(pg);
  add(pg, holdLit(new THREE.MeshStandardMaterial({ color: 0xffffff, map: net, roughness: 0.95 }), 0.6));

  // Round 3 (frame 6): tie-down straps over each pallet and down to the floor rings, with their ratchets (one draw).
  const st = [];
  for (const [x, z, w, h, l] of PALLETS) {
    const top = Y0 + 0.08 + h + 0.07;
    for (const dz of [-l * 0.3, l * 0.3]) {
      st.push([Box(w + 0.1, 0.012, 0.05, 1), x, top, z + dz]);
      for (const sd of [-1, 1]) {
        st.push([Box(0.012, h + 0.1, 0.05, 1), x + sd * (w / 2 + 0.05), top - (h + 0.1) / 2, z + dz]);
        st.push([Box(0.05, 0.05, 0.1, 1), x + sd * (w / 2 + 0.06), Y0 + 0.55, z + dz]);   // ratchet
      }
    }
    for (const dz of [-l / 2 - 0.25, l / 2 + 0.25]) st.push([Box(0.04, 0.012, 0.55, 1).rotateX(Math.sign(dz) * 0.9), x, Y0 + 0.28, z + dz * 0.92]);   // down to the floor rings
  }
  add(bake(st), holdLit(new THREE.MeshStandardMaterial({ color: 0x6a6a3c, roughness: 0.9 }), 0.5, 1.2));

  // Cables: bundles and loops sagging between the ribs along the upper walls and the ceiling (one draw).
  const cab = [], rngC = (i) => (Math.sin(i * 12.9898) * 43758.5453) % 1;
  let ci = 0;
  for (const s of [-1, 1]) for (const [ang, r, sag] of [[0.55, 0.022, 0.06], [0.62, 0.014, 0.1], [0.7, 0.03, 0.04], [0.82, 0.012, 0.16], [0.45, 0.018, 0.12]]) {
    const yy = CY + R * Math.cos(ang) - 0.05, xx = s * (R * Math.sin(ang) - 0.05);
    for (let z = Z0 + 0.75; z < Z1 - 1.5; z += 1.5) {
      const sg = sag * (0.6 + 0.8 * Math.abs(rngC(ci++)));
      const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(xx, yy, z), new THREE.Vector3(xx * 0.97, yy - 2 * sg, z + 0.75), new THREE.Vector3(xx, yy, z + 1.5));
      cab.push([new THREE.TubeGeometry(c, 6, r, 4, false), 0, 0, 0]);
    }
  }
  add(bake(cab), holdLit(new THREE.MeshStandardMaterial({ color: 0x2a2c2a, roughness: 0.7 }), 0.6));

  // Portholes: small round windows, moonlight blue (HDR so they bloom), with a dark rim.
  const glass = [], rims = [];
  for (const [s, z] of [[1, -11.4], [-1, -15.8], [1, -7.0], [-1, -3.4]]) {
    const y = CY + 0.55, x = s * (Math.sqrt(R * R - 0.55 * 0.55) - 0.03);
    glass.push([new THREE.CircleGeometry(0.16, 20).rotateY(-s * Math.PI / 2), x, y, z]);
    rims.push([new THREE.TorusGeometry(0.18, 0.04, 6, 20).rotateY(Math.PI / 2), x - s * 0.01, y, z]);
  }
  add(bake(glass), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.16, 0.36, 0.9) }));
  add(bake(rims), new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.6 }));

  // The way down to the pod: a red-lit opening in the aft bulkhead with the glow pooling on the floor.
  const door = add(new THREE.PlaneGeometry(1.3, 1.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(4.0, 0.3, 0.12) }));
  door.position.set(0, Y0 + 0.75, Z1 + 0.06);
  const poolMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'varying vec2 vUv; void main(){ vec2 d = (vUv - vec2(0.5, 1.0)) * vec2(1.6, 1.0); float k = exp(-dot(d,d) * 5.0); gl_FragColor = vec4(vec3(1.0, 0.08, 0.04) * k * 0.9, 1.0); }' });
  const pool = add(new THREE.PlaneGeometry(2.3, 4).rotateX(-Math.PI / 2), poolMat);
  pool.position.set(0, Y0 + 0.01, Z1 - 2);

  // A few dim red night lamps along the ceiling (glow in post).
  const lamps = [];
  for (let z = Z0 + 1.5; z < Z1; z += 4.5) lamps.push([Box(0.16, 0.03, 0.3, 1), 0.35, CY + R - 0.1, z, 0, 0, 0.35]);
  add(bake(lamps), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.03, 0.02) }));

  // Poly Haven props (CC0, tools/props.mjs): crates and ammo cans on the pallets, jerrycans and a toolbox on the
  // floor, a first-aid box on the wall, a caged work lamp with a red bulb. Lit by the same fake hold light.
  const T0 = Y0 + 0.08 + PALLETS[0][3] + 0.06, T1 = Y0 + 0.08 + PALLETS[1][3] + 0.06;
  const PROPS = { // name: [[x, y, z, yaw, size (longest side, m)], ...]
    old_military_crate: [[-0.62, T0, -11.25, 0.1, 0.85], [-0.6, T1, -7.2, -0.05, 0.85]],
    ammo_box: [[-0.75, T0, -10.35, 1.5, 0.32], [-0.48, T0, -10.25, 1.7, 0.32], [-0.62, T0 + 0.17, -10.3, 1.55, 0.32], [-0.2, Y0, -9.3, 0.3, 0.32]],
    metal_jerrycan_green: [[-0.22, Y0, -11.95, 1.4, 0.48], [-0.05, Y0, -12.25, 1.9, 0.48]],
    metal_toolbox: [[0.86, Y0, -10.9, -1.4, 0.55]],
    medical_box: [[1.5, CY + 0.15, -9.6, Math.PI / 2, 0.4]],
    industrial_pipe_lamp: [[0.55, CY + R - 0.55, -7.0, 0, 0.45]],
  };
  const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  for (const [name, list] of Object.entries(PROPS)) {
    const p = gl.loadAsync(new URL(`../../assets/props/${name}.glb`, import.meta.url).href).then((g) => {
      // Every copy of a prop is baked into one mesh per material: one draw per prop however many copies.
      g.scene.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(g.scene), size = box.getSize(new THREE.Vector3());
      const byMat = new Map();
      g.scene.traverse((o) => { if (o.isMesh) (byMat.get(o.material) || byMat.set(o.material, []).get(o.material)).push(o); });
      const M = new THREE.Matrix4(), S = new THREE.Matrix4(), off = new THREE.Matrix4();
      for (const [m, meshes] of byMat) {
        const parts = [];
        for (const [x, y, z, yaw, len] of list) {
          const k = len / Math.max(size.x, size.y, size.z);
          const lift = name === 'industrial_pipe_lamp' ? -box.max.y * k : -box.min.y * k;   // the lamp hangs from the ceiling
          off.makeTranslation(-(box.min.x + box.max.x) / 2, 0, -(box.min.z + box.max.z) / 2);
          M.makeRotationY(yaw).setPosition(x, y + lift, z).multiply(S.makeScale(k, k, k)).multiply(off);
          for (const o of meshes) parts.push(floatGeo(o.geometry).applyMatrix4(new THREE.Matrix4().multiplyMatrices(M, o.matrixWorld)));
        }
        m.envMapIntensity = 0;
        if (m.emissiveMap) m.emissive.setRGB(3, 0.2, 0.08); else holdLit(m, 0.5);
        root.add(new THREE.Mesh(mergeGeometries(parts), m));
      }
    }).catch((e) => console.warn('prop', name, e));
    (ctx.loading ||= []).push(p);
  }

  const crew = addHoldCrew(ctx, root, Y0, PALLETS[0], (m) => holdLit(m, 0.25, 1.6));
  // Hide what can't be seen from inside the tube; no moonlight in here (faked in the materials instead).
  const T = (ctx.tint ||= {}), keep = {};
  const OUT = ['terrain', 'cloud'];
  const gate = viewGate(ctx, 'hold', root, () => {
    if (T.moonLight) { keep.moon = T.moonLight.intensity; keep.shadow = T.moonLight.castShadow; T.moonLight.intensity = 0; T.moonLight.castShadow = false; }
    if (T.skyLight) { keep.sky = T.skyLight.intensity; T.skyLight.intensity = 0.6; }
    for (const k of OUT) if (ctx.benchTargets[k]) ctx.benchTargets[k].object.visible = false;
  }, () => {
    if (T.moonLight) { T.moonLight.intensity = keep.moon; T.moonLight.castShadow = keep.shadow; }
    if (T.skyLight) T.skyLight.intensity = keep.sky;
    for (const k of OUT) if (ctx.benchTargets[k]) ctx.benchTargets[k].object.visible = true;
  });
  ctx.benchTargets.hold = { object: root, label: 'Hold hidden' };
  return {
    update(dt, t) {
      if (!gate()) return;
      root.updateMatrixWorld(); HOLD_INV.copy(root.matrixWorld).invert();
      crew.update(1 / 30, performance.now() / 1000);
      for (const k of OUT) if (ctx.benchTargets[k]) ctx.benchTargets[k].object.visible = false;   // terrain arrives late
    },
  };
}

// Plain float copy (position, normal, uv) of a quantized glTF geometry, so copies can be transformed and merged.
function floatGeo(src) {
  const g = new THREE.BufferGeometry();
  for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    const a = src.attributes[k]; if (!a) continue;
    const f = new Float32Array(a.count * n);
    for (let i = 0; i < a.count; i++) { f[i * n] = a.getX(i); f[i * n + 1] = a.getY(i); if (n === 3) f[i * n + 2] = a.getZ(i); }
    g.setAttribute(k, new THREE.BufferAttribute(f, n));
  }
  g.setIndex(src.index ? Array.from(src.index.array) : null);
  return g;
}

// Box UVs in metres (so the net texture keeps its scale on every face): project each face on its own plane.
function boxUV(g) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    const [u, v] = ax > 0.5 ? [p.getZ(i), p.getY(i)] : ay > 0.5 ? [p.getX(i), p.getZ(i)] : [p.getX(i), p.getY(i)];
    uv.setXY(i, u / 1.1, v / 1.1);
  }
  uv.needsUpdate = true;
}
