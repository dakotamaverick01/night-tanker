// Small shared helpers for interiors built in code (pod.js, cockpit.js, hold.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Bake a list of [geometry, x, y, z, rx, ry, rz] into one geometry: one draw per material.
export function bake(parts) {
  const m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  return mergeGeometries(parts.map(([g, x, y, z, rx = 0, ry = 0, rz = 0]) =>
    g.applyMatrix4(m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one))));
}
export const Box = (w, h, d, s = 4) => new THREE.BoxGeometry(w, h, d, s, s, 1);

// Canvas texture helper: draw(g, w, h) paints it.
export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// Show `root` only while ctx.view === name (views can switch at run time: main.js setView). Call every frame;
// returns true while active. Acts only when the view changes, so the ?bench hide switches still work.
export function viewGate(ctx, name, root, enter, leave) {
  let was = null;
  return () => {
    const on = ctx.view === name;
    if (on !== was) { root.visible = on; if (on) enter?.(); else if (was) leave?.(); was = on; }
    return on;
  };
}
