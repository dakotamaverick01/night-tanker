// Loads one of the three Meshy jets (assets/jets/*.glb, made by tools/jets.mjs: already turned to nose -Z,
// real size in metres, placed, front-heavy triangles, meshopt-compressed). One mesh, one material, one draw each.
// Pushes its promise onto ctx.loading, so main.js keeps "Tap to begin" waiting until every jet has arrived.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const base = new URL('../../assets/', import.meta.url);

// Returns a promise of the jet's mesh, added to `parent` when it arrives. `look` tunes the Meshy material:
// { metalness, roughness, colour } (Meshy's maps read too shiny and too pale under moonlight).
// `dir`: assets sub-folder (jets, or props for the hold's Meshy props).
export function loadJet(ctx, name, parent, look = {}, dir = 'jets') {
  const p = loader.loadAsync(new URL(`${dir}/${name}.glb`, base).href).then((gltf) => {
    let mesh = null;
    gltf.scene.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
    gltf.scene.updateMatrixWorld(true);
    mesh.removeFromParent();
    mesh.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale);   // keeps quantize's node scale
    const m = mesh.material;
    m.side = THREE.FrontSide;   // from the pod the camera sits inside the tanker's tail: its hull must cull
    m.envMapIntensity = 0;
    if (look.metalness !== undefined) m.metalness = look.metalness;
    if (look.roughness !== undefined) m.roughness = look.roughness;
    if (look.colour) m.color.set(look.colour);
    if (m.map) m.map.anisotropy = Math.min(4, ctx.renderer.capabilities.getMaxAnisotropy());
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = name;
    parent.add(mesh);
    return mesh;
  });
  (ctx.loading ||= []).push(p);
  return p;
}
