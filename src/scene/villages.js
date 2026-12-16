// Village lights for terrain.js (split out to keep files small).
import * as THREE from 'three';

// Village lights: little orange clusters strung along the valley floors (as in the owner's pod photo), 1 draw.
// Drawn just before the terrain (renderOrder -101) and lifted a little, so ridges in front hide them.
export function villages(H, X, HN, ALT, height) {
  const n = HN + 1, pts = [], col = [];
  let s = 4711;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const lo = (i, j, r) => { let m = 1e9; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) m = Math.min(m, H[(j + b) * n + i + a]); return m; };
  for (let j = 6; j < HN - 6; j++) {
    for (let i = 6; i < HN - 6; i++) {
      const x = X[i], z = X[j], h = H[j * n + i];
      if (Math.max(Math.abs(x), Math.abs(z)) > 45000 || h > 2300 - ALT) continue;
      if (h - lo(i, j, 5) > 30 || rnd() > 0.035) continue;        // valley floor only, a few spots
      const big = rnd() < 0.2, m = big ? 6 + rnd() * 10 : 1 + rnd() * 5, r = big ? 600 : 160;   // Mac run: big towns spread out, so they read as lights not one blob
      for (let q = 0; q < m; q++) {
        const px = x + (rnd() - 0.5) * r, pz = z + (rnd() - 0.5) * r;
        pts.push(px, height(px, pz, 200) + 25, pz);
        const k = 0.4 + rnd() * 0.45;   // owner play-tests: 1.6-4.0 and then 0.7-1.6 still bloomed a town into one glaring blob
        col.push(k, k * (0.42 + rnd() * 0.2), k * 0.1);
      }
      if (pts.length > 6000) break;
    }
    if (pts.length > 6000) break;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const p = new THREE.Points(geo, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, fog: false, transparent: true }));
  p.frustumCulled = false;
  p.renderOrder = -101;
  return p;
}
