// Tanker stand-in (NEON-001): a KC-135-sized airframe in ctx.plane (nose -Z, aft +Z, up +Y), built in code
// (tanker-geo.js). Worn grey paint: colour, normal and roughness maps at 2048², generated here (no downloads).
// Lights are glowing emissive only (HDR MeshBasicMaterial, they bloom in post): two rows of pilot director lights
// under the forward fuselage, red/green wingtips, white tail light, a flashing red belly anti-collision beacon.
// The boom nozzle light is boom.js. Cost: 5 draws (+2 in the shadow pass), about 80k triangles, 0 lights.
import * as THREE from 'three';
import { build, hull, wingLE, wingY, TIP } from './tanker-geo.js';

const N = 2048;

function seeded(seed) {
  let s = seed | 0;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

// Tileable value noise: grid of g cells over the N-pixel tile.
function noiseField(g, rnd) {
  const v = new Float32Array(g * g).map(() => rnd() * 2 - 1);
  return (x, y) => {
    const fx = (x / N) * g, fy = (y / N) * g, ix = Math.floor(fx), iy = Math.floor(fy);
    let tx = fx - ix, ty = fy - iy; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
    const x0 = ix % g, y0 = iy % g, x1 = (ix + 1) % g, y1 = (iy + 1) % g;
    const a = v[y0 * g + x0], b = v[y0 * g + x1], c = v[y1 * g + x0], d = v[y1 * g + x1];
    return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  };
}

// Worn grey paint panels. Texture u = around / span, v = along the airflow (dirt streaks run along v).
function paintMaps() {
  const rnd = seeded(135);
  const big = noiseField(8, rnd), mid = noiseField(32, rnd), fine = noiseField(256, rnd), streak = noiseField(64, rnd);
  const streakY = noiseField(4, rnd);
  const ROWS = 8, RH = N / ROWS;
  // Per row: panel cut positions -> distance to the nearest cut and the panel id for each x.
  const dist = [], pid = [];
  for (let r = 0; r < ROWS; r++) {
    const cuts = []; let x = Math.floor(rnd() * 200);
    while (x < N + 40) { cuts.push(x % N); x += 170 + Math.floor(rnd() * 260); }
    const d = new Float32Array(N), id = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      let best = 1e9, k = 0;
      for (let c = 0; c < cuts.length; c++) {
        let e = Math.abs(i - cuts[c]); e = Math.min(e, N - e);
        if (e < best) { best = e; k = c; }
      }
      d[i] = best; id[i] = (k * 37 + r * 11 + (i > cuts[k] ? 1 : 0) * 5) & 255;
    }
    dist.push(d); pid.push(id);
  }
  const H = new Float32Array(N * N), col = new Uint8Array(N * N * 4), rough = new Uint8Array(N * N * 4);
  const tint = new Float32Array(256).map(() => rnd() * 2 - 1);
  for (let y = 0; y < N; y++) {
    const r = Math.floor(y / RH), dy = Math.min(y % RH, RH - (y % RH)), dr = dist[r], ir = pid[r];
    const sy = streakY(0, y) * 0.5 + 0.5;
    for (let x = 0; x < N; x++) {
      const dx = dr[x], dl = Math.min(dx, dy);
      const line = dl < 1.6 ? 1 : dl < 2.6 ? 2.6 - dl : 0;
      // Rivet rows 7 px in from each seam, every 14 px.
      const along = dx < dy ? y : x, rv = Math.abs(dl - 7) < 1.3 && (along % 14) < 2.6 ? 1 : 0;
      const n = big(x, y) * 0.6 + mid(x, y) * 0.3 + fine(x, y) * 0.1;
      const st = Math.max(0, streak(x * 4, y * 0.25)) * sy;
      const p = tint[ir[x]];
      const i = y * N + x;
      H[i] = -line * 1.0 + rv * 0.45 + fine(x, y) * 0.06 + mid(x, y) * 0.05 - Math.min(dl, 40) * 0.0016;
      // Colour: KC-135 grey, panel-to-panel tint, patchy wear, dirt streaks, dark seams, lighter rivets.
      let g = 0.37 + p * 0.03 + n * 0.02 - st * 0.07 - line * 0.11 + rv * 0.04;
      const worn = Math.max(0, n - 0.5) * 0.3;   // chipped, lighter worn spots
      g += worn;
      const o = i * 4;
      col[o] = Math.max(0, Math.min(255, (g * 0.97) * 255));
      col[o + 1] = Math.max(0, Math.min(255, (g * 1.0) * 255));
      col[o + 2] = Math.max(0, Math.min(255, (g * 1.05) * 255));
      col[o + 3] = 255;
      const ro = 0.5 + n * 0.12 + st * 0.2 + line * 0.25 - worn * 0.6;
      rough[o + 1] = Math.max(0, Math.min(255, ro * 255));   // roughness reads G
      rough[o] = rough[o + 2] = 0; rough[o + 3] = 255;
    }
  }
  const nor = new Uint8Array(N * N * 4), K = 2.2;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const hx = H[y * N + ((x + 1) % N)] - H[y * N + ((x - 1 + N) % N)];
    const hy = H[((y + 1) % N) * N + x] - H[((y - 1 + N) % N) * N + x];
    let nx = -hx * K, ny = -hy * K; const l = 1 / Math.sqrt(nx * nx + ny * ny + 1);
    const o = (y * N + x) * 4;
    nor[o] = (nx * l * 0.5 + 0.5) * 255; nor[o + 1] = (ny * l * 0.5 + 0.5) * 255; nor[o + 2] = (l * 0.5 + 0.5) * 255; nor[o + 3] = 255;
  }
  const tex = (data, srgb) => {
    const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { map: tex(col, true), normalMap: tex(nor), roughnessMap: tex(rough) };
}

export function create(ctx) {
  const group = new THREE.Group();
  group.name = 'tanker';
  ctx.plane.add(group);

  const maps = paintMaps();
  const paint = new THREE.MeshStandardMaterial({ ...maps, color: 0xffffff, metalness: 0.35, roughness: 1,
    normalScale: new THREE.Vector2(0.9, 0.9) });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0b0d12, metalness: 0.6, roughness: 0.25,
    roughnessMap: maps.roughnessMap, normalMap: maps.normalMap, normalScale: new THREE.Vector2(0.3, 0.3) });

  const geo = build();
  const body = new THREE.Mesh(geo.paint, paint);
  const glass = new THREE.Mesh(geo.dark, dark);
  body.castShadow = true; body.receiveShadow = true;
  glass.receiveShadow = true;
  group.add(body, glass);

  // Steady lights: one InstancedMesh of small boxes with HDR per-instance colours (one draw).
  const steady = [];
  const RED = new THREE.Color(3.2, 0.25, 0.18), GREEN = new THREE.Color(0.25, 3.2, 0.7), WHITE = new THREE.Color(3, 2.9, 2.6);
  // Pilot director lights: two rows of 10 segments under the forward fuselage (left: elevation, right:
  // telescope). Red/amber ends ("up"/"down", "fore"/"aft"), green centre band, white index segments.
  const PDL = [RED, RED, new THREE.Color(3, 1.4, 0.2), GREEN, GREEN, new THREE.Color(2.6, 2.8, 2.4), GREEN, GREEN,
    new THREE.Color(3, 1.4, 0.2), RED];
  for (const s of [1, -1]) for (let k = 0; k < 10; k++) {
    const z = -25 + k * 0.5 + 0.25, p = hull(z, Math.PI - s * 0.42, 0.03);
    steady.push({ p, s: [0.32, 0.07, 0.38], c: PDL[k].clone().multiplyScalar(0.55), ry: 0, rz: s * 0.42 });
  }
  for (const s of [1, -1]) {   // wingtip nav lights: red to port (-X), green to starboard (+X)
    steady.push({ p: [s * (TIP + 0.05), wingY(TIP) + 0.02, wingLE(TIP) + 0.9], s: [0.14, 0.14, 0.3], c: s > 0 ? GREEN : RED });
  }
  steady.push({ p: [0, 0.86, 5.45], s: [0.16, 0.16, 0.12], c: WHITE });   // tail light
  const box = new THREE.BoxGeometry(1, 1, 1);
  const inst = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: true }), steady.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  steady.forEach((l, i) => {
    q.setFromEuler(e.set(0, l.ry || 0, l.rz || 0));
    m.compose(new THREE.Vector3(...l.p), q, new THREE.Vector3(...l.s));
    inst.setMatrixAt(i, m); inst.setColorAt(i, l.c);
  });
  inst.computeBoundingSphere();
  group.add(inst);

  // Anti-collision beacon on the belly, mid fuselage: a red dome that double-flashes.
  const beaconMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.15, 0.01, 0.01) });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), beaconMat);
  const bp = hull(-11, Math.PI, -0.02);
  beacon.position.set(bp[0], bp[1], bp[2]);
  group.add(beacon);
  const ON = new THREE.Color(5, 0.35, 0.22), OFF = new THREE.Color(0.12, 0.01, 0.01);

  ctx.benchTargets.tanker = { object: group, label: 'Tanker hidden' };

  return {
    update(dt, t) {
      const ph = t % 1.25;
      const lit = ph < 0.09 || (ph > 0.22 && ph < 0.31);
      beaconMat.color.copy(lit ? ON : OFF);
    },
  };
}
