// Crew figures sculpted by tools/people.py (assets/people/*.glb: one mesh each, vertex colours, no textures).
// loadPerson returns a promise of the figure's group; `wrap(material)` lets a view add its own fake lighting.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
export function loadPerson(ctx, name, wrap) {
  const p = loader.loadAsync(new URL(`../../assets/people/${name}.glb`, import.meta.url).href).then((g) => {
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
      const nm = o.geometry.attributes.normal;   // thinned meshes can leave a zero normal (a NaN pixel that blooms)
      for (let i = 0; i < nm.count; i++) if (!(Math.hypot(nm.getX(i), nm.getY(i), nm.getZ(i)) > 1e-4)) nm.setXYZ(i, 0, 1, 0);
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, color: 0x5a5a5a });   // vertex colours are sRGB-ish: darken
      o.material = wrap ? wrap(mat) : mat;
    });
    return g.scene;
  });
  (ctx.loading ||= []).push(p);
  return p;
}
