// Cargo hold artwork and geometry helpers (split out of hold.js to keep files under 15 KB): the canvas textures
// (quilting, floor, cargo net, seat canvas) and the glTF copy / box-UV helpers.
import * as THREE from 'three';
import { canvasTex } from './util.js';

export function quiltTex() {   // stitched diamond quilting, pale grey-green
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
export function floorTex() {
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
export function netTex() {   // cargo under a green webbing net: olive boxes and drums, square net with buckles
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
export function seatTex() {   // red canvas seat backs, sewn webbing straps
  return canvasTex(256, 256, (g, W, H) => {
    g.fillStyle = '#8c1d16'; g.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 64) { g.fillStyle = '#6a1410'; g.fillRect(x + 4, 0, 6, H); g.fillRect(x + 54, 0, 6, H); }
    g.fillStyle = '#5a110d'; for (let y = 30; y < H; y += 80) g.fillRect(0, y, W, 10);
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.15})`; g.fillRect(Math.random() * W, Math.random() * H, 3, 3); }
  });
}


// Plain float copy (position, normal, uv) of a quantized glTF geometry, so copies can be transformed and merged.
export function floatGeo(src) {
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
export function boxUV(g) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    const [u, v] = ax > 0.5 ? [p.getZ(i), p.getY(i)] : ay > 0.5 ? [p.getX(i), p.getZ(i)] : [p.getX(i), p.getY(i)];
    uv.setXY(i, u / 1.1, v / 1.1);
  }
  uv.needsUpdate = true;
}
