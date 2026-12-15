// Paint artwork for jet-skin.js, drawn once in code on canvases (no image files):
//  - weatherTexture(): one tileable 512² map shared by all jets. R = panel lines and rivets, G = grime blotches,
//    B = streaks running along the airflow (texture v). Projected onto the jets in metres by jet-skin.js.
//  - buildAtlas(list): packs every marking a jet wears (letters, star-and-bar, stencils, lights) into one canvas;
//    returns the canvas and each marking's rectangle in it (0..1).
// Fonts: bold condensed sans drawn and squeezed sideways, close to the USAF block letters.
import * as THREE from 'three';

let rnd = 1;
const rand = () => ((rnd = (rnd * 16807) % 2147483647) - 1) / 2147483646;

// Tileable value noise on a grid of `n` cells, sampled at u, v in 0..1.
function noiseField(n, seed) {
  rnd = seed; const g = Array.from({ length: n * n }, rand);
  const at = (x, y) => g[((y % n + n) % n) * n + ((x % n + n) % n)];
  return (u, v) => {
    const x = u * n, y = v * n, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx, b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx;
    return a + (b - a) * sy;
  };
}

export function weatherTexture() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  // R: panel lines. Rows of panels of uneven length, offset like real skin, plus rivet dots along the seams.
  const R = document.createElement('canvas'); R.width = R.height = S;
  const r = R.getContext('2d');
  r.fillStyle = '#000'; r.fillRect(0, 0, S, S);
  r.strokeStyle = '#d0d0d0'; r.fillStyle = '#5a5a5a'; r.lineWidth = 1.1;
  rnd = 7;
  const rows = [0, 0.19, 0.34, 0.58, 0.71, 0.88, 1];
  for (let i = 0; i < rows.length - 1; i++) {
    const y0 = rows[i] * S, y1 = rows[i + 1] * S;
    r.beginPath(); r.moveTo(0, y0); r.lineTo(S, y0); r.stroke();
    let x = rand() * 0.2 * S;
    while (x < S) {
      r.beginPath(); r.moveTo(x, y0); r.lineTo(x, y1); r.stroke();
      if (rand() < 0.25) { const w = 14 + rand() * 30, h = 10 + rand() * 20, px = x + 8 + rand() * 40, py = y0 + 6 + rand() * Math.max(1, y1 - y0 - h - 12);
        r.strokeRect(px, py, w, h); }   // small access panels
      if (rand() < 0.5) for (let yy = y0 + 4; yy < y1; yy += 7) r.fillRect(x + 3, yy, 1, 1);   // rivets
      x += S * (0.12 + rand() * 0.22);
    }
    if (i % 2) for (let xx = 2; xx < S; xx += 7) r.fillRect(xx, y0 + 3, 1, 1);
  }
  const gn = noiseField(8, 11), gn2 = noiseField(32, 12), sn = noiseField(48, 13), sl = noiseField(4, 14);
  const img = g.createImageData(S, S), rd = r.getImageData(0, 0, S, S).data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, k = (y * S + x) * 4;
    const grime = Math.max(0, Math.min(1, (gn(u, v) * 0.7 + gn2(u, v) * 0.3 - 0.35) * 1.8));
    // streaks: thin along v (airflow), varying in strength along u
    const st = Math.max(0, sn(u, v * 0.08) * 1.4 - 0.45) * (0.4 + sl(u, v) * 0.9);
    img.data[k] = rd[k]; img.data[k + 1] = grime * 255; img.data[k + 2] = Math.min(255, st * 255); img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
  return t;
}

// ----- marking artwork. Each draws into (g, w, h) pixels; `o` is the marking's options. -----
function text(g, w, h, o) {
  const s = String(o.text), lines = s.split('\n');
  g.fillStyle = o.color; g.textAlign = 'center'; g.textBaseline = 'middle';
  const lh = h / lines.length;
  lines.forEach((ln, i) => {
    g.font = `${o.weight || 800} ${Math.round(lh * 0.92)}px "Arial Narrow", "Helvetica Neue", Helvetica, Arial, sans-serif`;
    const mw = g.measureText(ln).width || 1, sx = Math.min(1, (w * 0.96) / mw) * (o.squeeze || 1);
    g.save(); g.translate(w / 2, lh * (i + 0.53)); g.scale(sx * (o.stretch || 1), 1); g.fillText(ln, 0, 0); g.restore();
  });
}
function star(g, w, h, o) {   // star-and-bar, low-visibility: one tone, outlined, star knocked out
  const cx = w / 2, cy = h / 2, R = h * 0.44, lw = Math.max(2, h * 0.045), bh = h * 0.27, bx = w / 2 - lw;
  const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? R * 0.38 : R * 0.97; pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
  const shape = () => { g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.rect(cx - bx, cy - bh / 2, bx * 2, bh); };
  g.fillStyle = o.color; g.globalAlpha = o.fill ?? 0.4; shape(); g.fill('nonzero'); g.globalAlpha = 1;
  g.save(); g.globalCompositeOperation = 'destination-out';
  g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fill(); g.restore();
  g.strokeStyle = o.color; g.lineWidth = lw;
  g.beginPath(); g.arc(cx, cy, R, -Math.asin(bh / 2 / R), Math.PI + Math.asin(bh / 2 / R), true); g.stroke();
  g.beginPath(); g.arc(cx, cy, R, Math.asin(bh / 2 / R), Math.PI - Math.asin(bh / 2 / R)); g.stroke();
  const ex = Math.sqrt(R * R - (bh / 2) ** 2);
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * ex, cy - bh / 2); g.lineTo(cx + s * bx, cy - bh / 2); g.lineTo(cx + s * bx, cy + bh / 2); g.lineTo(cx + s * ex, cy + bh / 2); g.stroke(); }
  g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.stroke();
}
function flag(g, w, h) {   // the US flag, fin-sized
  for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#e6e2d8' : '#a3222c'; g.fillRect(0, (i * h) / 13, w, h / 13 + 1); }
  g.fillStyle = '#2b3460'; g.fillRect(0, 0, w * 0.42, (h * 7) / 13);
  g.fillStyle = '#e6e2d8';
  for (let r = 0; r < 9; r++) for (let c = 0; c < (r % 2 ? 5 : 6); c++) {
    g.beginPath(); g.arc(w * 0.42 * ((c + (r % 2 ? 1 : 0.5)) / 6), ((h * 7) / 13) * ((r + 0.5) / 9), h * 0.012 + 0.6, 0, 7); g.fill();
  }
}
function band(g, w, h, o) {   // AMC tail band: colour stripe with the base name in white
  g.fillStyle = o.color; g.fillRect(0, h * 0.08, w, h * 0.84);
  text(g, w, h * 0.9, { text: o.text, color: '#e8e8e2', squeeze: 0.9 });
}
function checks(g, w, h, o) {   // fin-cap checks
  const n = Math.round(w / (h / 2));
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? o.color : o.color2; g.fillRect((i * w) / n, (j * h) / 2, w / n + 1, h / 2 + 1); }
}
function slime(g, w, h, o) {   // formation light strip: a soft-edged bar (emissive)
  const gr = g.createLinearGradient(0, 0, 0, h), c = o.color || '#fff';
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.3, c); gr.addColorStop(0.7, c); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(w * 0.03, 0, w * 0.94, h);
}
function rescue(g, w, h, o) {   // rescue arrow + word
  g.fillStyle = o.color; g.strokeStyle = o.color; g.lineWidth = h * 0.08;
  g.beginPath(); g.moveTo(w * 0.05, h * 0.5); g.lineTo(w * 0.7, h * 0.5); g.stroke();
  g.beginPath(); g.moveTo(w * 0.95, h * 0.5); g.lineTo(w * 0.72, h * 0.22); g.lineTo(w * 0.72, h * 0.78); g.closePath(); g.fill();
  text(g, w * 0.62, h * 0.38, { text: 'RESCUE', color: o.color });
}
function tri(g, w, h, o) {   // ejection seat warning triangle
  g.fillStyle = o.color; g.beginPath(); g.moveTo(w / 2, h * 0.05); g.lineTo(w * 0.95, h * 0.92); g.lineTo(w * 0.05, h * 0.92); g.closePath(); g.fill();
  g.fillStyle = o.color2 || '#111'; g.beginPath(); g.moveTo(w / 2, h * 0.32); g.lineTo(w * 0.74, h * 0.8); g.lineTo(w * 0.26, h * 0.8); g.closePath(); g.fill();
}
function walkway(g, w, h, o) {   // walkway outline (two long lines) with NO STEP stencil outside
  g.fillStyle = o.color; const t = Math.max(2, h * 0.05);
  g.fillRect(0, 0, w, t); g.fillRect(0, h - t, w, t);
}
function lines(g, w, h, o) {   // receptacle guide lines (painted lead-in stripes)
  g.fillStyle = o.color; const n = o.n || 2, t = w * (o.t || 0.12);
  for (let i = 0; i < n; i++) g.fillRect((w - t) * (n === 1 ? 0.5 : i / (n - 1)), 0, t, h);
}
function soot(g, w, h, o) {   // soft dark smudge (exhaust soot, scorching)
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) / 2);
  gr.addColorStop(0, o.color); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.save(); g.translate(w / 2, h / 2); g.scale(w / Math.max(w, h), h / Math.max(w, h)); g.translate(-w / 2, -h / 2);
  g.fillRect(0, 0, w * (Math.max(w, h) / w), h * (Math.max(w, h) / h)); g.restore();
}
function stencil(g, w, h, o) {   // small maintenance stencil block: a few lines of tiny text-like dashes
  g.fillStyle = o.color; rnd = o.seed || 3;
  const n = o.rows || 3;
  for (let i = 0; i < n; i++) { let x = 0; const y = (i + 0.2) * (h / n), lh = (h / n) * 0.55;
    while (x < w * (0.6 + rand() * 0.4)) { const ww = w * (0.04 + rand() * 0.12); g.fillRect(x, y, ww, lh); x += ww + w * 0.03; } }
}
function patch(g, w, h, o) {   // touch-up paint over a spot (covers Meshy's made-up markings)
  const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.min(w, h) / 2);
  gr.addColorStop(0, o.color); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr;
  g.save(); g.translate(w / 2, h / 2); g.scale(w / Math.min(w, h), h / Math.min(w, h)); g.translate(-w / 2, -h / 2); g.fillRect(0, 0, w, h); g.restore();
}
const ART = { patch, text, star, flag, band, checks, slime, rescue, tri, walkway, lines, soot, stencil };

// list: [{ art, w, h (metres), ...options }]. Returns { canvas, rects: [[x, y, w, h] in 0..1] }.
export function buildAtlas(list, size = [2048, 1024], pxPerM = 150) {
  const [W, H] = size, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const items = list.map((d, i) => {
    const k = Math.min(1, (d.maxPx || 360) / (Math.max(d.w, d.h) * pxPerM));
    return { i, w: Math.max(8, Math.ceil(d.w * pxPerM * k)), h: Math.max(8, Math.ceil(d.h * pxPerM * k)) };
  });
  const order = [...items].sort((a, b) => b.h - a.h);
  let x = 2, y = 2, row = 0;
  const rects = [];
  for (const it of order) {
    if (x + it.w + 2 > W) { x = 2; y += row + 4; row = 0; }
    if (y + it.h > H) { console.warn('jet-paint: atlas full'); break; }
    const d = list[it.i];
    g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, it.w, it.h); g.clip();
    ART[d.art](g, it.w, it.h, d);
    g.restore();
    rects[it.i] = [x / W, y / H, it.w / W, it.h / H];
    x += it.w + 4; row = Math.max(row, it.h);
  }
  return { canvas: c, rects };
}
