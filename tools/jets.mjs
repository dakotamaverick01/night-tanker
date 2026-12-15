// Claude's jet prep tool: turns the approved Meshy models into the game's three .glb files. Not part of the site.
// Per jet: bake the turn (Meshy nose -X -> game nose -Z), real size in metres and the placement below into the
// geometry; then the triangle rule: the parts the player barely sees are simplified (borders locked, no cracks),
// the rest keeps Meshy's full detail; tangents dropped (three works them out), quantized, meshopt-compressed.
// Setup (scratch folder, no package.json in the repo):
//   cd /tmp/w7deps && npm i three@0.169.0 @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer
// Usage:  node tools/jets.mjs <folder with a10.glb f15e.glb kc135.glb> [out folder, default assets/jets]
import path from 'node:path';
import { createRequire } from 'node:module';

const req = createRequire((process.env.W7_DEPS || '/tmp/w7deps') + '/');
const { NodeIO } = req('@gltf-transform/core');
const { ALL_EXTENSIONS, EXTMeshoptCompression } = req('@gltf-transform/extensions');
const { dequantize, quantize, prune, meshopt } = req('@gltf-transform/functions');
const { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } = req('meshoptimizer');

// len: real length (m). place: where the model's nose tip and its lowest point go ([z of nose, y shift]).
// trim(c, n, b): true for triangles the player rarely sees (c centroid, n normal, b bounds). keep: share kept.
const JETS = {
  // Tanker: the receiver view looks up at the belly, tail and boom area; the top and the forward upper
  // fuselage are hardly ever seen. Nose at z = -34.7 puts the tail cone over boom.js's hinge (0, -2.6, 3.6).
  kc135: { len: 41.4, nose: -34.7, dy: 0.38, keep: 0.4, trim: (c, n) => n[1] > 0.25 && c[2] < 0 },
  // Receivers: centred on their own middle. From the pod only the front third or so shows, from above.
  f15e: { len: 19.43, centre: true, keep: 0.4, trim: (c, n, b) => c[2] > b.z0 + 0.4 * b.L || n[1] < -0.4 },
  a10: { len: 16.26, centre: true, keep: 0.4, trim: (c, n, b) => c[2] > b.z0 + 0.45 * b.L || n[1] < -0.4 },
};

const [src = '.', out = 'assets/jets'] = process.argv.slice(2);
await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

for (const [name, J] of Object.entries(JETS)) {
  const doc = await io.read(path.join(src, name + '.glb'));
  await doc.transform(dequantize());
  const root = doc.getRoot(), node = root.listNodes()[0], prim = root.listMeshes()[0].listPrimitives()[0];
  const ns = node.getScale()[0], nt = node.getTranslation();
  const P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL'), n = P.getCount();
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), v = [0, 0, 0];
  let x0 = 1e9, x1 = -1e9;
  for (let i = 0; i < n; i++) { P.getElement(i, v); const x = v[0] * ns + nt[0]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
  const S = J.len / (x1 - x0);
  let ymin = 1e9, xc = 0, zc = 0;
  for (let i = 0; i < n; i++) {   // game frame: z = model x (nose -Z), x = -model z, y up
    P.getElement(i, v);
    const mx = v[0] * ns + nt[0], my = v[1] * ns + nt[1], mz = v[2] * ns + nt[2];
    pos[i * 3] = -mz * S; pos[i * 3 + 1] = my * S; pos[i * 3 + 2] = mx * S;
    N.getElement(i, v); nor[i * 3] = -v[2]; nor[i * 3 + 1] = v[1]; nor[i * 3 + 2] = v[0];
    ymin = Math.min(ymin, my * S);
  }
  // Placement.
  const dz = J.centre ? -(x0 + x1) / 2 * S : J.nose - x0 * S, dy = J.centre ? 0 : J.dy;
  for (let i = 0; i < n; i++) { pos[i * 3 + 1] += dy; pos[i * 3 + 2] += dz; }
  const b = { z0: x0 * S + dz, L: J.len };

  // Triangle rule: split by region, simplify the trim set with its borders locked.
  const idx = Uint32Array.from(prim.getIndices().getArray());
  const keepT = [], trimT = [];
  const c = [0, 0, 0], e1 = [0, 0, 0], e2 = [0, 0, 0], fn = [0, 0, 0];
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b2 = idx[t + 1] * 3, d = idx[t + 2] * 3;
    for (let k = 0; k < 3; k++) { c[k] = (pos[a + k] + pos[b2 + k] + pos[d + k]) / 3; e1[k] = pos[b2 + k] - pos[a + k]; e2[k] = pos[d + k] - pos[a + k]; }
    fn[0] = e1[1] * e2[2] - e1[2] * e2[1]; fn[1] = e1[2] * e2[0] - e1[0] * e2[2]; fn[2] = e1[0] * e2[1] - e1[1] * e2[0];
    const l = Math.hypot(...fn) || 1; fn[0] /= l; fn[1] /= l; fn[2] /= l;
    (J.trim(c, fn, b) ? trimT : keepT).push(idx[t], idx[t + 1], idx[t + 2]);
  }
  const trimIdx = Uint32Array.from(trimT);
  const target = Math.floor(trimIdx.length * J.keep / 3) * 3;
  const [simp] = MeshoptSimplifier.simplify(trimIdx, pos, 3, target, 0.02, ['LockBorder']);
  const all = new Uint32Array(keepT.length + simp.length); all.set(keepT); all.set(simp, keepT.length);

  // Drop unused vertices; write back positions, normals, uvs; no tangents.
  const map = new Int32Array(n).fill(-1); let m = 0;
  for (let i = 0; i < all.length; i++) { if (map[all[i]] < 0) map[all[i]] = m++; all[i] = map[all[i]]; }
  const UV = prim.getAttribute('TEXCOORD_0'), np = new Float32Array(m * 3), nn = new Float32Array(m * 3), nu = new Float32Array(m * 2);
  for (let i = 0; i < n; i++) {
    const j = map[i]; if (j < 0) continue;
    for (let k = 0; k < 3; k++) { np[j * 3 + k] = pos[i * 3 + k]; nn[j * 3 + k] = nor[i * 3 + k]; }
    UV.getElement(i, v); nu[j * 2] = v[0]; nu[j * 2 + 1] = v[1];
  }
  prim.getAttribute('TANGENT')?.dispose();
  P.setArray(np); N.setArray(nn); UV.setArray(nu);
  prim.getIndices().setArray(m > 65535 ? all : Uint16Array.from(all));
  node.setScale([1, 1, 1]).setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]);
  doc.createExtension(EXTMeshoptCompression).setRequired(true);
  await doc.transform(prune(), quantize(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const file = path.join(out, name + '.glb');
  await io.write(file, doc);
  const tris = all.length / 3, bx = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9];
  for (let i = 0; i < m; i++) for (let k = 0; k < 3; k++) { bx[k * 2] = Math.min(bx[k * 2], np[i * 3 + k]); bx[k * 2 + 1] = Math.max(bx[k * 2 + 1], np[i * 3 + k]); }
  console.log(name, `${tris} tris (${keepT.length / 3} kept full, ${(trimIdx.length / 3)} -> ${simp.length / 3})`,
    'bounds x', bx[0].toFixed(2), bx[1].toFixed(2), 'y', bx[2].toFixed(2), bx[3].toFixed(2), 'z', bx[4].toFixed(2), bx[5].toFixed(2));
}
