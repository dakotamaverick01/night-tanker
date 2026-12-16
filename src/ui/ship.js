// Ship polish: the loading bar on the title card and the credits panel. Loaded before main.js, touches only the
// title card (#start, #go) and its own #credits panel. Counts every file three.js loads (jets, textures, props)
// through THREE.DefaultLoadingManager; the bar fills along the letterbox bar under "Loading".
import * as THREE from 'three';

const go = document.getElementById('go');
const M = THREE.DefaultLoadingManager;
let shown = 0;
M.onProgress = (_url, done, total) => {
  if (!go || !document.body.contains(go)) return;
  shown = Math.max(shown, total ? done / total : 0);   // never runs backwards when new files join the queue
  go.style.setProperty('--load', (shown * 100).toFixed(1) + '%');
  if (go.disabled) go.textContent = `LOADING ${Math.round(shown * 100)}%`;
};

const ROLES = [
  ['The crew of Lantern 51', 'Pilot · Copilot · Boom operator (you)'],
  ['On the radio', 'Warden (AWACS) · Brass 31 and 32 (F-15E) · Tusk 45 (A-10)'],
  ['', 'All call signs, units and people are invented. The aircraft and the refuelling procedures are real.'],
];
const ASSETS = [
  'Mountains: Terrain Tiles on AWS Open Data (Mapzen and contributors), NASA/USGS SRTM',
  'Snow: contains modified Copernicus Sentinel data 2022',
  'Moon: NASA / GSFC / Arizona State University (LRO), public domain',
  'Cargo props: Poly Haven, CC0 (Jack Mava, DanKit, Ulan Cabanilla, Mateusz Sadek)',
  'Radio sounds: Freesound, CC0 · Refuelling audio reference: DVIDS, public domain',
  'Stand-in voices: Kokoro-82M (hexgrad), Apache-2.0',
  'Engine: three.js (MIT)',
];

function credits() {
  const p = document.createElement('div');
  p.id = 'credits';
  p.innerHTML = '<div class="roll"><h2>NIGHT TANKER</h2>' +
    ROLES.map(([a, b]) => `<p>${a ? `<b>${a}</b><br>` : ''}${b}</p>`).join('') +
    '<h3>With thanks to</h3>' + ASSETS.map((a) => `<p class="small">${a}</p>`).join('') +
    '<p class="small">Full list: assets/CREDITS.md</p></div><button type="button">CLOSE</button>';
  p.querySelector('button').onclick = (e) => { e.stopPropagation(); p.remove(); };
  return p;
}
export function showCredits() { if (!document.getElementById('credits')) document.body.appendChild(credits()); }

const start = document.getElementById('start');
if (start) {
  const b = document.createElement('button');
  b.id = 'show-credits'; b.type = 'button'; b.textContent = 'CREDITS';
  b.onclick = (e) => { e.stopPropagation(); showCredits(); };
  start.appendChild(b);
}
window.__nightTankerCredits = showCredits;   // the story's end card can call this (src/story is another thread's)
