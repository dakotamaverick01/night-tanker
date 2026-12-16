// Painted mountain backdrops for the cinematic seats (Stage A round 2): matte paintings of the real Hindu Kush made
// offline by tools/matte.py (real heights, real Sentinel-2 winter snow, moon or dawn light, haze, village lights),
// saved as transparent WebP strips (assets/sky/matte-<name>.webp). Each strip is wrapped on a cylinder round the
// camera, 3 km out, at fixed compass angles, so it stays put when the player looks around and the real sky, moon
// and stars show above its ridgeline. A seat asks for one with `matte: { img, az, hfov, el0, el1 }` (degrees; az 0 =
// ahead, 90 = right; elevations of the strip's bottom and top). Opaque (cut out at its ridgeline): drawn after the
// real terrain, over it, writing depth so the stars behind it are hidden and the jets in front still draw. Cost: 1 draw, 0 lights, one texture per painting (loaded on first use).
import * as THREE from 'three';

const D = 3000;
const VS = /* glsl */ `varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FS = /* glsl */ `uniform sampler2D uMap; uniform float uK; uniform vec3 uTint; varying vec2 vU;
void main() { vec4 c = texture2D(uMap, vU); if (c.a < 0.5) discard; gl_FragColor = vec4(c.rgb * uTint * uK, 1.0); }`;

function strip(m) {   // cylinder section, rows at equal elevation angles (matches the painting's rows)
  const cols = 64, rows = 12, pos = [], uv = [], idx = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const a = THREE.MathUtils.degToRad(m.az + (i / cols - 0.5) * m.hfov), e = THREE.MathUtils.degToRad(m.el0 + (j / rows) * (m.el1 - m.el0));
    pos.push(D * Math.sin(a), D * Math.tan(e), -D * Math.cos(a)); uv.push(i / cols, j / rows);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const k = j * (cols + 1) + i; idx.push(k, k + cols + 1, k + 1, k + 1, k + cols + 1, k + cols + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}

export function create(ctx) {
  const loader = new THREE.TextureLoader(), maps = {};
  const mat = new THREE.ShaderMaterial({ uniforms: { uMap: { value: null }, uK: { value: 1 }, uTint: { value: new THREE.Color(1, 1, 1) } },
    vertexShader: VS, fragmentShader: FS, depthWrite: true, depthTest: true, fog: false, side: THREE.DoubleSide });   // (GL skips depth writes when the test is off; terrain.js clears depth after itself, so this still draws over it)
  const card = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  card.frustumCulled = false; card.renderOrder = -5; card.visible = false;
  ctx.scene.add(card);
  // The painted deep sky (seat.sky, tools/starfield.py): opaque, drawn first, no depth; the moon draws over it.
  const skyMat = new THREE.ShaderMaterial({ uniforms: { uMap: { value: null }, uK: { value: 1 }, uTint: { value: new THREE.Color(1, 1, 1) } },
    vertexShader: VS, fragmentShader: FS.replace('if (c.a < 0.5) discard;', ''), depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide });
  const sky = new THREE.Mesh(new THREE.BufferGeometry(), skyMat);
  sky.frustumCulled = false; sky.renderOrder = -300; sky.visible = false;
  ctx.scene.add(sky);
  const tex = (img) => {
    if (!maps[img]) { maps[img] = loader.load(new URL(`../../assets/sky/${img}.webp`, import.meta.url).href); maps[img].colorSpace = THREE.SRGBColorSpace; maps[img].anisotropy = 4; }
    return maps[img];
  };
  let shown = null, skyShown = null, gen = -1, t0 = 0;
  return {
    update(dt, t) {
      const sk = ctx.skyStrip;
      sky.visible = !!sk && !!tex(sk?.img || 'sky-moon').image;
      if (ctx.tint?.stars) ctx.tint.stars.visible = !sk;   // the live star points step aside for the painting
      if (sky.visible) {
        if (skyShown !== sk) { sky.geometry.dispose(); sky.geometry = strip(sk); skyMat.uniforms.uMap.value = maps[sk.img]; skyMat.uniforms.uK.value = sk.k ?? 1; skyShown = sk; }
        ctx.camera.getWorldPosition(sky.position);
      }
      const m = ctx.matte;
      card.visible = !!m && !!tex('matte-' + (m?.img || 'moon')).image;
      if (!card.visible) return;
      if (shown !== m) { card.geometry.dispose(); card.geometry = strip(m); mat.uniforms.uMap.value = maps['matte-' + m.img]; if (m.tint) mat.uniforms.uTint.value.setRGB(...m.tint); mat.uniforms.uK.value = m.k ?? 1; shown = m; }
      ctx.camera.getWorldPosition(card.position);   // at infinity: rides with the eye, keeps its compass angles
      // Stage B fix (owner: the moon shot's mountains stood still, so the plane seemed to bob in place): the painted
      // ridges slide aft past the jets. seat.matte.drift = degrees a second (the side the camera looks at flows
      // aft), drift0 = where the slide starts; restarts on every cut to the seat.
      // Story time (summed frame steps), not the wall clock: on a slow frame the story slows too, and the strip
      // must not outrun the shot and show its edge (final review run: a seam in the moon shot).
      if (ctx.lookGen !== gen) { gen = ctx.lookGen; t0 = 0; }
      t0 += Math.min(dt, 0.1);
      card.rotation.y = THREE.MathUtils.degToRad((m.drift || 0) * t0 + (m.drift0 || 0));
    },
  };
}
