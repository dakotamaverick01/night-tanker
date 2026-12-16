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

// Box-projected texture in world metres (plain boxes get stretched 0..1 UVs per face): every face shows the map at
// `perM` repeats per metre, picked by its normal. Works on MeshStandardMaterial with a map.
export function worldMap(mat, perM = 1) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uPerM = { value: perM };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP, vWN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP, vWN; uniform float uPerM;')
      .replace('#include <map_fragment>', `vec3 an = abs(vWN); vec2 wuv = (an.x > an.y && an.x > an.z ? vWP.zy : an.y > an.z ? vWP.xz : vWP.xy) * uPerM;
        diffuseColor *= texture2D(map, wuv);`);
  };
  mat.customProgramCacheKey = () => 'worldMap' + perM;
  return mat;
}

// Aircraft cabin skin: painted panels with seams and rivet rows, a few darker access plates and scuffs. 512 x 512, 1 m.
export function skinTex(seed = 3) {
  let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const t = canvasTex(512, 512, (g, W, H) => {
    g.fillStyle = '#b4b6b4'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${0.03 + rnd() * 0.05})`; g.fillRect(rnd() * W, rnd() * H, 4 + rnd() * 60, 2 + rnd() * 30); }
    for (const [x, y, w, h] of [[40, 60, 150, 110], [300, 300, 160, 120], [330, 40, 120, 70]]) {
      g.fillStyle = '#9c9e9c'; g.fillRect(x, y, w, h); g.strokeStyle = '#5a5c5c'; g.lineWidth = 3; g.strokeRect(x, y, w, h);
      g.fillStyle = '#4a4c4c'; for (const [a, b] of [[x + 8, y + 8], [x + w - 8, y + 8], [x + 8, y + h - 8], [x + w - 8, y + h - 8]]) { g.beginPath(); g.arc(a, b, 3.5, 0, 7); g.fill(); }
    }
    g.strokeStyle = '#3c3e3e'; g.lineWidth = 4;
    for (const v of [0, 256]) { g.beginPath(); g.moveTo(v, 0); g.lineTo(v, H); g.stroke(); g.beginPath(); g.moveTo(0, v); g.lineTo(W, v); g.stroke(); }
    g.fillStyle = '#6a6c6c';
    for (const v of [12, 244, 268, 500]) for (let k = 6; k < 512; k += 22) { g.beginPath(); g.arc(v, k, 2.4, 0, 7); g.fill(); g.beginPath(); g.arc(k, v, 2.4, 0, 7); g.fill(); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
