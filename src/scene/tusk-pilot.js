// Tusk 45 in his canopy (Stage B): the dawn hand-raise. Helmet with the visor down and the mask on (no face, the
// project's rule), shoulders, and a right arm that lifts into a raised open hand. The Meshy A-10's canopy is solid,
// so the figure draws over it (no depth test) and a thin glass bubble with a sky sheen goes on top. Chest-up only, so
// from the shots that use it (`wave`, `sunrise`) it always sits inside the canopy's outline.
// The story drives ctx.tusk = { look: 0..1 (helmet turns up toward the boom), hand: 0..1 (arm up) }.
// Cost: 5 draws (body, head, upper arm, forearm, glass), only in the views listed below. 0 lights.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const VIEWS = { wave: 1 };   // story-run fix: drawn without depth test, so never in the wide sunrise shot (the wave shot is now review-only)
const HEAD = [0, 0.98, -4.55];   // helmet centre in the A-10's frame (its pilot's eye: receiver.js seat)

function painted(g, c) {   // one flat vertex colour per part, so parts can merge into one draw
  g = g.index ? g.toNonIndexed() : g;
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set(c, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
}

export function create(ctx) {
  const T = ctx.tusk = { look: 0, hand: 0 };
  const root = new THREE.Group();
  const mat = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.1, depthTest: false, depthWrite: false, ...o });

  // Body: torso (flight suit + harness), with the head (helmet, visor, mask, hose) on its own pivot so it can turn.
  const suit = [0.035, 0.04, 0.035], harness = [0.02, 0.02, 0.018], helmet = [0.07, 0.075, 0.07], visor = [0.02, 0.025, 0.035], maskC = [0.09, 0.1, 0.09];
  const torso = mergeGeometries([
    painted(new THREE.CapsuleGeometry(0.2, 0.12, 4, 10).scale(1.25, 1, 0.75).translate(0, -0.42, 0.05), suit),
    painted(new THREE.BoxGeometry(0.46, 0.05, 0.3).translate(0, -0.26, 0.05), harness),   // shoulder straps
  ]);
  const body = new THREE.Mesh(torso, mat());
  const head = new THREE.Group();
  const headGeo = mergeGeometries([
    painted(new THREE.SphereGeometry(0.15, 14, 10).scale(1, 1.08, 1.1), helmet),
    painted(new THREE.SphereGeometry(0.152, 14, 8, Math.PI * 0.62, Math.PI * 0.76, Math.PI * 0.32, Math.PI * 0.3).scale(1.02, 1.1, 1.12), visor),
    painted(new THREE.CylinderGeometry(0.045, 0.06, 0.1, 8).rotateX(Math.PI / 2 + 0.5).translate(0, -0.08, -0.13), maskC),
    painted(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 6).rotateZ(0.9).translate(0.07, -0.16, -0.06), maskC),   // hose
  ]);
  const headMesh = new THREE.Mesh(headGeo, mat({ roughness: 0.45 }));
  head.add(headMesh);
  root.add(body, head);

  // Left arm (the near side in the `wave` shot; the right hand stays on the stick): shoulder -> upper arm, elbow -> forearm and glove.
  const shoulder = new THREE.Group(); shoulder.position.set(-0.24, -0.3, 0.05);
  const elbow = new THREE.Group(); elbow.position.set(0, -0.27, 0);
  const upper = new THREE.Mesh(painted(new THREE.CapsuleGeometry(0.055, 0.18, 3, 8).translate(0, -0.135, 0), suit), mat());
  const fore = new THREE.Mesh(mergeGeometries([
    painted(new THREE.CapsuleGeometry(0.05, 0.17, 3, 8).translate(0, -0.12, 0), suit),
    painted(new THREE.BoxGeometry(0.1, 0.1, 0.035).translate(0, -0.3, 0), [0.05, 0.05, 0.045]),   // open glove: palm, four fingers, thumb
    ...[-0.036, -0.012, 0.012, 0.036].map((x, i) => painted(new THREE.BoxGeometry(0.02, 0.085 + (i === 1 || i === 2 ? 0.015 : 0), 0.025)
      .rotateZ(x * 2).translate(x * 1.15, -0.39, 0), [0.05, 0.05, 0.045])),
    painted(new THREE.BoxGeometry(0.025, 0.065, 0.025).rotateZ(0.8).translate(0.07, -0.27, 0), [0.05, 0.05, 0.045]),
  ]), mat());
  fore.rotation.y = Math.PI / 2 - 0.2;   // palm toward the left side (the camera)
  fore.scale.setScalar(1.25);
  shoulder.add(upper, elbow); elbow.add(fore);
  root.add(shoulder);
  for (const m of [body, headMesh, upper, fore]) m.renderOrder = 30;

  // Canopy glass: a thin bubble over the model's canopy, sky sheen at grazing angles, tint straight on.
  const glass = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(0.52, 0.42, 1.25),
    new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uSky: { value: new THREE.Color(1.0, 0.7, 0.45) } },
      vertexShader: 'varying vec3 vN, vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform vec3 uSky; varying vec3 vN, vV; void main() { float f = pow(1.0 - abs(dot(vN, vV)), 3.0); gl_FragColor = vec4(mix(vec3(0.03, 0.04, 0.05), uSky * 0.6, f), 0.12 + 0.55 * f); }' }));
  glass.position.set(0, -0.12, 0.25); glass.renderOrder = 31;
  root.add(glass);
  root.position.set(...HEAD);
  for (const o of [body, head, shoulder]) o.scale.setScalar(0.82);   // Stage B fix: read as a cartoon; smaller, a dark silhouette against the dawn
  root.visible = false;
  let parent = null;

  return {
    update(dt, t) {
      const R = ctx.receiver;
      const on = !!VIEWS[ctx.view] && R?.name === 'a10';
      root.visible = on;
      if (!on) return;
      if (parent !== R.group) { parent = R.group; parent.add(root); }
      // Helmet: a small idle scan, turning up and forward toward the boom as `look` rises.
      const lk = T.look;
      head.rotation.set(0.55 * lk + 0.03 * Math.sin(t * 0.7), 0.25 * Math.sin(t * 0.37) * (1 - lk) + 0.12 * lk, 0, 'YXZ');
      // Arm: down at his side (hidden below the sill) -> raised, palm toward the tanker, a slight hold-steady sway.
      const h = T.hand, sway = 0.05 * Math.sin(t * 2.2) * h;
      shoulder.rotation.set(1.85 * h + sway, 0, -0.15 - 0.2 * h, 'XYZ');   // forward and up, ahead of the helmet
      elbow.rotation.set(1.2 * h, 0, 0, 'XYZ');                             // forearm upright, open palm
    },
  };
}
