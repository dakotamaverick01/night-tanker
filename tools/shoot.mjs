// Claude's review tool: serves the repo locally (Three.js from a local copy, not the CDN), opens it in headless
// Chromium at 844x390 (phone held sideways), taps "begin", waits, and saves a screenshot plus the on-screen readout
// for each view. Headless fps is meaningless; draw calls and triangles are real. Not part of the site.
// One-time setup in a scratch folder (outside the repo, no package.json here):
//   mkdir -p /tmp/w7deps && cd /tmp/w7deps && npm init -y && npm i three@0.169.0
// Usage:  node tools/shoot.mjs <outPrefix> ["query" ...]      e.g.  node tools/shoot.mjs /tmp/nt "view=pod"
// Env: W7_DEPS (folder with node_modules/three), CHROME (browser path), WAIT (ms after begin, default 2500).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { createRequire } from 'node:module';

const repo = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const deps = process.env.W7_DEPS || '/tmp/w7deps';
const THREE_DIR = path.join(deps, 'node_modules/three');
let chromium;
try { ({ chromium } = createRequire(deps + '/')('playwright-core')); } catch { ({ chromium } = createRequire(import.meta.url)('playwright')); }
const [out = '/tmp/shot', ...queries] = process.argv.slice(2);
const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4' };
const srv = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const file = u.startsWith('/three/') ? path.join(THREE_DIR, u.slice(7)) : path.join(repo, u === '/' ? 'index.html' : u);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  let body = fs.readFileSync(file);
  if (file.endsWith('.html')) body = body.toString()
    .replace('https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js', '/three/build/three.module.js')
    .replace('https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/', '/three/examples/jsm/');
  res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }); res.end(body);
}).listen(0);
const port = srv.address().port;
const opts = { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] };
if (process.env.CHROME) opts.executablePath = process.env.CHROME;
const browser = await chromium.launch(opts);
const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
let errors = 0;
page.on('pageerror', (e) => { errors++; console.log('PAGE ERROR', e.message); });
page.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && console.log('CONSOLE', m.text()));
for (const [i, q] of (queries.length ? queries : ['']).entries()) {
  await page.goto(`http://localhost:${port}/${q ? '?' + q.replace(/^\?/, '') : ''}`);
  await page.waitForSelector('#go:not([disabled])', { timeout: 60000 });
  await page.click('#go');
  await page.waitForTimeout(Number(process.env.WAIT || 2500));
  if (process.env.EVAL) { const r = await page.evaluate(process.env.EVAL); if (r !== undefined) console.log("EVAL", JSON.stringify(r)); await page.waitForTimeout(1500); }   // e.g. EVAL="__tanker.view='hold'" with ?debug
  const file = `${out}-${i + 1}.jpg`;
  await page.screenshot({ path: file, type: 'jpeg', quality: 80 });
  console.log(file, '|', q || '(start)', '|', (await page.textContent('#perf')).trim().replace(/\s+/g, ' '));
}
await browser.close(); srv.close();
if (errors) process.exit(1);
