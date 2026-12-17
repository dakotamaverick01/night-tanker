// Canvas textures for the boom pod (pod.js): worn wall paint, and the boom operator's panel face.
// Panel: night lighting is dim red-orange edge-lit lettering; dial faces are drawn here, needles are meshes (pod.js).
import * as THREE from 'three';

export function noiseTex(size, base, vary, seed) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), img = g.createImageData(size, size);
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < size * size; i++) {
    const v = base + (rnd() - 0.5) * vary;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2;   // scuffs and panel lines
  for (let i = 0; i < 18; i++) { const y = rnd() * size; g.beginPath(); g.moveTo(0, y); g.lineTo(size, y + (rnd() - 0.5) * 8); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// Panel face: the strip of the boom operator's panel that shows between the window sill and the bottom of the
// screen, 0.62 x 0.078 m (2048 x 256). DIALS = dial centres and radii in panel metres (x right, y up from the
// centre), shared with pod.js so the needle meshes sit on them. LAMPS = the status lamp windows.
export const PANEL = { w: 0.88, h: 0.078 };   // wide strip, gauge row like the approved station still (B)
export const DIALS = { elev: [-0.25, 0, 0.026], azim: [-0.17, 0, 0.026], tele: [0.17, 0, 0.026], press: [0.25, 0, 0.026] };
// Stage A finish: annunciator lenses with the word in the glass (lit = readable from the eye), five of them.
export const LAMPS = [[-0.118, 0.019, 'LIMIT'], [-0.059, 0.019, 'READY'], [0, 0.019, 'CONTACT'], [0.059, 0.019, 'DISC'], [0.118, 0.019, 'BRKWY']];
export const LAMP = { w: 0.05, h: 0.019 };

// The lens words, one cell per lamp (pod.js picks the cell per instance). White on dark grey: the lamp's
// colour tints it, so an unlit lens still shows its word faintly, as real annunciators do.
export function lampWords() {
  const cw = 256, ch = 96, c = document.createElement('canvas'); c.width = cw * LAMPS.length; c.height = ch;
  const g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  LAMPS.forEach(([, , t], i) => {
    g.fillStyle = '#2a2a2a'; g.fillRect(i * cw, 0, cw, ch);
    g.fillStyle = '#fff'; g.font = `bold ${t.length > 5 ? 50 : 58}px monospace`; g.fillText(t, i * cw + cw / 2, ch / 2 + 3);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function panelTex() {
  const W = 2048, H = Math.round(W * PANEL.h / PANEL.w), S = W / PANEL.w, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const px = (x) => W / 2 + x * S, py = (y) => H / 2 - y * S;
  g.fillStyle = '#16181a'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '90,94,98'},0.12)`; g.fillRect(Math.random() * W, Math.random() * H, 3, 3); }
  g.strokeStyle = '#050607'; g.lineWidth = 6;   // sub-panel seams with screw heads
  for (const x of [-0.29, -0.21, -0.105, 0.105, 0.21, 0.29]) { g.beginPath(); g.moveTo(px(x), 0); g.lineTo(px(x), H); g.stroke(); }
  g.fillStyle = '#3a3e42';
  for (const x of [-0.3, -0.12, 0.12, 0.3]) for (const y of [0.031, -0.031]) { g.beginPath(); g.arc(px(x), py(y), 8, 0, 7); g.fill(); }
  const glow = '#ff7a52', dim = '#c05a3c';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const dial = (key, label, ticks, lo, hi) => {
    const [x, y, r] = DIALS[key], cx = px(x), cy = py(y), R = r * S;
    g.fillStyle = '#2a2d30'; g.beginPath(); g.arc(cx, cy, R * 1.12, 0, 7); g.fill();   // bezel
    g.fillStyle = '#050607'; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
    g.strokeStyle = glow; g.lineWidth = 5;
    for (let i = 0; i <= ticks; i++) {
      const a = Math.PI * (0.75 + 1.5 * i / ticks), r0 = R * (i % 2 ? 0.8 : 0.7);
      g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * R * 0.9, cy + Math.sin(a) * R * 0.9); g.stroke();
    }
    g.fillStyle = dim; g.font = 'bold 26px monospace';
    g.fillText(lo, cx - R * 0.42, cy + R * 0.6); g.fillText(hi, cx + R * 0.42, cy + R * 0.6);
    g.fillStyle = glow; g.font = 'bold 24px monospace'; g.fillText(label, cx, cy + R * 0.3);
  };
  dial('elev', 'ELEV', 10, '0', '50');
  dial('azim', 'AZ', 12, 'L', 'R');
  dial('tele', 'TELE', 10, '0', '18');
  dial('press', 'PRESS', 8, '0', '80');
  // Outer gauges (fixed needles, printed) and lamp clusters, as in the approved still.
  const fixed = (x, r, label, a) => {
    DIALS['_' + label] = [x, 0, r]; dial('_' + label, label, 8, '', '');
    const cx = px(x), cy = py(0), R = r * S;
    g.strokeStyle = '#ffd0a0'; g.lineWidth = 7; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R * 0.8, cy + Math.sin(a) * R * 0.8); g.stroke();
    delete DIALS['_' + label];
  };
  fixed(-0.39, 0.022, 'FUEL', -2.2); fixed(-0.325, 0.02, 'HYD', -1.2); fixed(0.325, 0.02, 'ALT', -0.4); fixed(0.39, 0.022, 'IAS', 0.6);
  for (const [x, y, t] of LAMPS) {   // lamp housings; the glowing lenses are meshes (pod.js) so they can switch
    const hw = LAMP.w / 2 * S, hh = LAMP.h / 2 * S;
    g.fillStyle = '#2a2d30'; g.fillRect(px(x) - hw - 9, py(y) - hh - 9, 2 * hw + 18, 2 * hh + 18);
    g.fillStyle = '#000'; g.fillRect(px(x) - hw - 3, py(y) - hh - 3, 2 * hw + 6, 2 * hh + 6);
  }
  g.fillStyle = '#2a2d30'; g.fillRect(px(-0.065), py(-0.006) - 6, px(0.122) - px(-0.065), py(-0.024) - py(-0.006) + 12);
  g.fillStyle = dim; g.font = 'bold 20px monospace'; g.fillText('OFFLOAD LB', px(-0.085), py(-0.015));
  g.font = 'bold 18px monospace'; g.fillText('RCVR', px(0.133), py(-0.011)); g.fillText('LB', px(0.133), py(-0.02));   // the receiver's fuel (beat 5)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// Live readouts, one canvas, two rows (one draw): top = offload counter, bottom = the receiver's fuel (beat 5's race:
// red and flashing when low; dashes when there's no number). Redrawn only when a number changes.
export function counter() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  let last = -1, lastR = '';
  g.textAlign = 'right'; g.textBaseline = 'middle';
  const draw = (n, r = null, blink = false) => {
    n = Math.floor(n);
    if (n !== last) {
      last = n; g.fillStyle = '#050505'; g.fillRect(0, 0, 256, 64);
      g.fillStyle = '#ffb070'; g.font = 'bold 46px monospace'; g.fillText(String(n).padStart(6, '0'), 244, 34); tex.needsUpdate = true;
    }
    const key = r === null ? '-' : Math.floor(r) + (blink ? 'b' : '');
    if (key !== lastR) {
      lastR = key; g.fillStyle = '#050505'; g.fillRect(0, 64, 256, 64);
      g.fillStyle = r === null ? '#3a2418' : r < 200 ? (blink ? '#ff3a24' : '#5a1810') : '#ffb070';
      g.font = 'bold 50px monospace'; g.fillText(r === null ? '----' : String(Math.floor(r)).padStart(4, '0'), 236, 98); tex.needsUpdate = true;
    }
  };
  draw(0);
  return { tex, draw };
}

// Quilted insulation blanket round the window (diamond stitching, puffy shading). UVs in metres: repeat sets the size.
export function quiltTex() {
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d'), gr = g.createRadialGradient(n / 2, n / 2, 10, n / 2, n / 2, n * 0.62);
  gr.addColorStop(0, '#8a8478'); gr.addColorStop(1, '#3a3632');
  g.fillStyle = gr; g.fillRect(0, 0, n, n);
  g.strokeStyle = '#1a1816'; g.lineWidth = 6;
  g.beginPath(); g.moveTo(n / 2, 0); g.lineTo(n, n / 2); g.lineTo(n / 2, n); g.lineTo(0, n / 2); g.closePath(); g.stroke();
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(7, 7); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Side console face (still B): rows of toggle switches, rotary knobs, placards and a few lit lamps. 512 x 704.
export function consoleTex(seed) {
  const W = 512, H = 704, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  g.fillStyle = '#2b2f33'; g.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 176) {   // sub-panels with seams and screws
    g.fillStyle = '#34393e'; g.fillRect(10, y + 8, W - 20, 160); g.strokeStyle = '#0c0d0e'; g.lineWidth = 4; g.strokeRect(10, y + 8, W - 20, 160);
    g.fillStyle = '#5a6066'; for (const [x, yy] of [[22, 20], [W - 22, 20], [22, 156], [W - 22, 156]]) { g.beginPath(); g.arc(x, y + yy, 5, 0, 7); g.fill(); }
    const kind = Math.floor(rnd() * 3);
    for (let i = 0; i < 6; i++) {
      const x = 60 + i * 78, cy = y + 96;
      g.fillStyle = '#d8d4c8'; g.fillRect(x - 26, y + 30, 52, 10);   // placard (no readable text)
      if (kind === 0) { g.fillStyle = '#111'; g.beginPath(); g.arc(x, cy, 26, 0, 7); g.fill(); g.fillStyle = '#9aa0a6'; g.fillRect(x - 3, cy - 24, 6, 20); }
      else if (kind === 1) { g.fillStyle = '#101214'; g.fillRect(x - 12, cy - 12, 24, 24); g.fillStyle = '#c8ccd0'; g.fillRect(x - 4, cy - 40 + (rnd() < 0.5 ? 0 : 36), 8, 30); }
      else { g.fillStyle = '#000'; g.fillRect(x - 18, cy - 14, 36, 28); const l = rnd(); g.fillStyle = l < 0.25 ? '#3cff6a' : l < 0.4 ? '#ffb030' : l < 0.5 ? '#ff3a20' : '#2a2622';
        g.shadowColor = g.fillStyle; g.shadowBlur = 14; g.fillRect(x - 14, cy - 10, 28, 20); g.shadowBlur = 0; }
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
