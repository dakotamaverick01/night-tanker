// Crew figures sculpted by tools/people.py (assets/people/*.glb: one mesh each, vertex colours, no textures).
// loadPerson returns a promise of the figure's group; `wrap(material)` lets a view add its own fake lighting.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
export function loadPerson(ctx, name, wrap) {
  const p = loader.loadAsync(new URL(`../../assets/people/${name}.glb`, import.meta.url).href).then((g) => {
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
      o.material = wrap ? wrap(mat) : mat;
    });
    return g.scene;
  });
  (ctx.loading ||= []).push(p);
  return p;
}
