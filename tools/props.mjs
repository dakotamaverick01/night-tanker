// Claude's prop prep tool: squeezes Meshy prop models for the game (assets/props/*.glb). Not part of the site.
// Textures to 512 px JPEG, no normal/metal maps needed at this size in red night light, tangents dropped, quantized,
// meshopt-compressed. Size and placement are done in code (hold.js). Setup as tools/jets.mjs, plus: npm i sharp
// Usage:  node tools/props.mjs <in.glb> <out.glb>
import { createRequire } from 'node:module';
const req = createRequire((process.env.W7_DEPS || '/tmp/w7deps') + '/');
const { NodeIO } = req('@gltf-transform/core');
const { ALL_EXTENSIONS, EXTMeshoptCompression } = req('@gltf-transform/extensions');
const { dedup, weld, prune, quantize, meshopt, textureCompress } = req('@gltf-transform/functions');
const { MeshoptEncoder, MeshoptDecoder } = req('meshoptimizer');
const sharp = req('sharp');

const [src, out] = process.argv.slice(2);
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(src);
for (const m of doc.getRoot().listMaterials()) {
  m.getNormalTexture()?.dispose(); m.getMetallicRoughnessTexture()?.dispose(); m.getOcclusionTexture()?.dispose();
  m.setMetallicFactor(0); m.setRoughnessFactor(1);
}
for (const p of doc.getRoot().listMeshes().flatMap((x) => x.listPrimitives())) p.getAttribute('TANGENT')?.dispose();
doc.createExtension(EXTMeshoptCompression).setRequired(true);
await doc.transform(dedup(), weld(), prune(), textureCompress({ encoder: sharp, targetFormat: 'jpeg', resize: [512, 512], quality: 80 }),
  quantize(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(out, doc);
const tris = doc.getRoot().listMeshes().flatMap((x) => x.listPrimitives()).reduce((a, p) => a + p.getIndices().getCount() / 3, 0);
console.log(out, tris, 'tris');
