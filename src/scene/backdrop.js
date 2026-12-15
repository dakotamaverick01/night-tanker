// Painted mountain backdrop for the telephoto shots (Stage A, target frame 1: the tanker crossing the moon).
// The real terrain is far below and coarse at 9° of lens; for those seats a card 3 km out, filling the lower frame,
// paints three ridgelines in the shader: moonlit snow on the slopes facing the moon, dark rock, haze between ranges,
// and a few village lights in the nearest valley. Shown only when the seat asks (main.js seat.backdrop). 1 draw, 0 lights.
import * as THREE from 'three';

const VS = /* glsl */ `varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FS = /* glsl */ `
uniform float uTime, uMoonX;
uniform vec3 uSky, uSnow, uRock;
varying vec2 vU;
float h1(float x) { return fract(sin(x * 127.1) * 43758.5453); }
float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f) * 2.0 - 1.0; }
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float ridge(float x, float s) {   // sharp, peaky skyline: ridged noise, 5 octaves
  float a = 0.5, r = 0.0;
  for (int i = 0; i < 5; i++) { r += a * (1.0 - abs(n1(x + s))); x *= 2.03; a *= 0.48; s += 17.0; }
  return r;
}
void main() {
  vec2 u = vU;
  vec3 col = vec3(0.0); float alpha = 0.0;
  // far to near: each layer drawn over the last
  for (int L = 0; L < 3; L++) {
    float fl = float(L);
    float freq = 2.6 + fl * 1.4, base = 0.16 - fl * 0.05, amp = 0.32 - fl * 0.06;
    float x = u.x * freq + fl * 9.3;
    float top = base + amp * ridge(x, fl * 31.0);
    if (u.y < top) {
      float e = 0.0015 * freq;
      float slope = (amp * ridge(x + e * freq, fl * 31.0) - amp * ridge(x - e * freq, fl * 31.0)) / (2.0 * e);   // d(top)/du
      float depth = top - u.y;
      // gullies: streaks running down the slopes
      vec2 q = vec2(u.x * (60.0 + 40.0 * fl) + u.y * slope * 40.0, u.y * 45.0);
      float g = n2(q) * 0.6 + n2(q * 3.1) * 0.4;
      float lit = clamp(0.5 + slope * uMoonX * 0.5, 0.0, 1.0);          // slopes facing the moon
      float snow = smoothstep(0.5, 0.7, g * 0.7 + 0.45 * (1.0 - smoothstep(0.0, 0.12, depth)) - 0.35 * (1.0 - lit));
      vec3 c = mix(uRock * (0.4 + 0.6 * lit), uSnow * (0.25 + 0.95 * lit * lit), snow);
      c *= 1.0 - 0.85 * smoothstep(0.02, 0.2, depth);                  // valleys fall into shadow
      float haze = (2.0 - fl) / 2.0;                                       // farther ranges sink into the sky
      c = mix(c, uSky, haze * 0.55);
      col = c; alpha = 1.0;
      if (L == 2) {   // village lights low in the nearest valley
        vec2 vp = vec2(u.x * 220.0, u.y * 220.0);
        float v = step(0.996, h2(floor(vp))) * step(u.y, 0.07) * smoothstep(0.35, 0.45, u.x) * (1.0 - smoothstep(0.55, 0.65, u.x));
        col += vec3(1.6, 1.0, 0.45) * v;
      }
    }
  }
  if (alpha < 0.5) discard;
  gl_FragColor = vec4(col, 1.0);
}`;

export function create(ctx) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uMoonX: { value: -1 }, uSky: { value: new THREE.Color(0.02, 0.03, 0.06) },
      uSnow: { value: new THREE.Color(0.2, 0.24, 0.33) }, uRock: { value: new THREE.Color(0.012, 0.016, 0.028) } },
    vertexShader: VS, fragmentShader: FS, fog: false,
  });
  const card = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  card.frustumCulled = false; card.renderOrder = -5; card.visible = false;
  ctx.scene.add(card);
  const D = 3000, fwd = new THREE.Vector3();
  return {
    update(dt, t) {
      const on = !!ctx.backdrop;
      card.visible = on;
      if (!on) return;
      const cam = ctx.camera;
      const h = 2 * D * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2), w = h * cam.aspect;
      card.quaternion.copy(cam.quaternion);
      fwd.set(0, 0, -1).applyQuaternion(cam.quaternion);
      // fills the frame's lower part: centre the card so its top edge sits at the top of the frame
      card.position.copy(cam.position).addScaledVector(fwd, D);
      card.scale.set(w * 1.05, h * 1.05, 1);
      mat.uniforms.uTime.value = t;
    },
  };
}
