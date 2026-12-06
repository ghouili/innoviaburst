import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- renderer / scene ----------
const canvas = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const DARK_BG = new THREE.Color('#07090d'), LIGHT_BG = new THREE.Color('#eef2f6');
scene.background = DARK_BG.clone();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
camera.position.set(0, 0.4, 11);

const key = new THREE.DirectionalLight('#ffffff', 2.2); key.position.set(4, 6, 5); scene.add(key);
const rim = new THREE.DirectionalLight('#1ec8f0', 3.0); rim.position.set(-6, 2, -4); scene.add(rim);

// ---------- materials (two states, lerped) ----------
const darkChrome = { color: new THREE.Color('#9aa6b5'), metalness: 1, roughness: 0.18, clearcoat: 1 };
const lightCeramic = { color: new THREE.Color('#f4f6f8'), metalness: 0.15, roughness: 0.42, clearcoat: 0.4 };
const accentDark = new THREE.Color('#1ec8f0'), accentLight = new THREE.Color('#1f5fa0');

const mPolish = new THREE.MeshPhysicalMaterial({ ...darkChrome, flatShading: true });
const mBrushed = new THREE.MeshPhysicalMaterial({ ...darkChrome, roughness: 0.34, flatShading: true });
const mAccent = new THREE.MeshPhysicalMaterial({ color: accentDark.clone(), metalness: 0.6, roughness: 0.25, emissive: accentDark.clone(), emissiveIntensity: 0.35 });
const mLine = new THREE.LineBasicMaterial({ color: accentDark.clone(), transparent: true, opacity: 0 });

// ---------- sculpture: The Burst ----------
const root = new THREE.Group(); scene.add(root);
const sculpt = new THREE.Group(); root.add(sculpt);
const parts = []; // {obj, dir, dist, layer}

function addPart(mesh, dir, dist, layer) {
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 20), mLine);
  mesh.add(edges);
  mesh.userData.base = mesh.position.clone();
  sculpt.add(mesh);
  parts.push({ obj: mesh, dir: dir.clone().normalize(), dist, layer });
}

// layer 1 — core
const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 0), mAccent);
addPart(core, new THREE.Vector3(0, 0, 1), 0, 1);

// layer 2 — radiating shards (fibonacci sphere)
const N = 28, golden = Math.PI * (3 - Math.sqrt(5));
for (let i = 0; i < N; i++) {
  const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = golden * i;
  const dir = new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r);
  const len = 0.9 + ((i * 37) % 11) / 11 * 1.3;
  const g = new THREE.ConeGeometry(0.09 + (i % 3) * 0.03, len, 4, 1);
  g.translate(0, len / 2 + 0.55, 0);
  const m = new THREE.Mesh(g, i % 7 === 0 ? mAccent : mPolish);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  addPart(m, dir, 0.9, 2);
}

// layer 3 — shell plates: each face of an icosahedron, extruded into a thin plate
{
  const ico = mergeVertices(new THREE.IcosahedronGeometry(1.55, 0));
  const pos = ico.attributes.position, idx = ico.index;
  for (let f = 0; f < idx.count; f += 3) {
    if ((f / 3) % 3 === 1) continue; // leave gaps so the core reads through
    const a = new THREE.Vector3().fromBufferAttribute(pos, idx.getX(f));
    const b = new THREE.Vector3().fromBufferAttribute(pos, idx.getX(f + 1));
    const c = new THREE.Vector3().fromBufferAttribute(pos, idx.getX(f + 2));
    const cen = a.clone().add(b).add(c).divideScalar(3);
    const n = cen.clone().normalize();
    // build plate in local space, shrunk toward centroid
    const s = 0.86, la = a.clone().sub(cen).multiplyScalar(s), lb = b.clone().sub(cen).multiplyScalar(s), lc = c.clone().sub(cen).multiplyScalar(s);
    const q = new THREE.Quaternion().setFromUnitVectors(n, new THREE.Vector3(0, 0, 1));
    const shape = new THREE.Shape([la, lb, lc].map(v => { const p = v.clone().applyQuaternion(q); return new THREE.Vector2(p.x, p.y); }));
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 });
    const m = new THREE.Mesh(g, mBrushed);
    m.quaternion.copy(q.clone().invert());
    m.position.copy(cen);
    addPart(m, n, 1.7, 3);
  }
}

// layer 4 — orbit rings
for (let i = 0; i < 2; i++) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(2.35 + i * 0.25, 0.018, 8, 160), mPolish);
  m.rotation.set(Math.PI / 2 + (i ? 0.35 : -0.25), 0.2 * i, 0);
  addPart(m, new THREE.Vector3(0, i ? 1 : -1, 0), 1.1, 4);
}

// blueprint grid floor
const grid = new THREE.GridHelper(14, 28, accentDark, accentDark);
grid.position.y = -2.9; grid.material.transparent = true; grid.material.opacity = 0; scene.add(grid);

// ---------- state driven by scroll ----------
const S = { explode: 0, blue: 0, light: 0, x: 0, y: 0, scale: 1, spin: 0 };
const meta = document.getElementById('meta');

function applyState() {
  for (const p of parts) {
    const e = p.layer === 1 ? 0 : S.explode * p.dist * (p.layer === 3 ? 1 : p.layer === 4 ? 1.2 : 1);
    p.obj.position.copy(p.obj.userData.base).addScaledVector(p.dir, e);
  }
  mLine.opacity = S.blue;
  grid.material.opacity = S.blue * 0.35;
  const t = S.light;
  for (const m of [mPolish, mBrushed]) {
    m.color.copy(darkChrome.color).lerp(lightCeramic.color, t);
    m.metalness = THREE.MathUtils.lerp(1, lightCeramic.metalness, t);
    m.roughness = THREE.MathUtils.lerp(m === mBrushed ? 0.34 : 0.18, lightCeramic.roughness, t);
    m.clearcoat = THREE.MathUtils.lerp(1, 0.4, t);
  }
  const acc = accentDark.clone().lerp(accentLight, t);
  mAccent.color.copy(acc); mAccent.emissive.copy(acc); mAccent.emissiveIntensity = 0.35 * (1 - t);
  mLine.color.copy(acc); grid.material.color.copy(acc);
  scene.background.copy(DARK_BG).lerp(LIGHT_BG, t);
  rim.color.copy(acc); rim.intensity = THREE.MathUtils.lerp(3, 0.6, t);
  scene.environmentIntensity = THREE.MathUtils.lerp(1, 0.8, t);
  // CSS mirror of the material state
  const css = document.documentElement.style;
  css.setProperty('--bg', '#' + scene.background.getHexString());
  css.setProperty('--fg', t > 0.5 ? '#0d1b2a' : '#e8edf3');
  css.setProperty('--mute', t > 0.5 ? '#4b5a6c' : '#8a97a8');
  css.setProperty('--accent', '#' + acc.getHexString());
  css.setProperty('--line', t > 0.5 ? 'rgba(31,95,160,.18)' : 'rgba(120,170,230,.16)');
  css.setProperty('--grid', S.blue.toFixed(3));
  const narrow = innerWidth < 760;
  root.position.set(narrow ? 0 : S.x, narrow ? -2.2 + S.y * 2.4 : S.y, 0);
  root.scale.setScalar(S.scale * (narrow ? 0.85 : 1));
}

// sections sit at p = 0, 1/3, 2/3, 1 -> timeline units 0,1,2,3 ; each state holds around its section
const S0 = { x: 2.3, y: 0, scale: 0.9 };
Object.assign(S, S0);
const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' } })
  .to(S, { x: -2.5, explode: 1, blue: 1, scale: 0.95, duration: 0.7 }, 0.15)        // -> Fig.01 exploded blueprint
  .to(S, { x: 2.4, explode: 0.3, blue: 0.25, light: 1, duration: 0.7 }, 1.15)       // -> Fig.02 material transition
  .to(S, { x: 0, y: 1.55, scale: 0.5, explode: 0.12, blue: 0.5, duration: 0.7 }, 2.15) // -> Fig.03 editorial
  .to({}, { duration: 0.15 }, 2.85);

let lenis;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.09 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
ScrollTrigger.create({
  trigger: 'main', start: 'top top', end: 'bottom bottom', scrub: reduced ? true : 0.6,
  onUpdate: self => { tl.progress(self.progress); },
});

// ---------- pointer + loop ----------
const pointer = new THREE.Vector2(), tilt = new THREE.Vector2();
addEventListener('pointermove', e => { pointer.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5); });

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  camera.position.z = w < 760 ? 15 : 11; // fit on mobile
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

const clock = new THREE.Clock();
let frames = 0, fpsT = 0, fps = 0;
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!reduced && !window.__lab.frozen) S.spin += dt * 0.12;
  tilt.lerp(pointer, 0.06);
  sculpt.rotation.set(0.25 + tilt.y * 0.4, S.spin + tilt.x * 0.6, 0.08);
  applyState();
  renderer.render(scene, camera);
  meta.textContent = `FIG. 0${Math.min(3, Math.round(tl.progress() * 3))} — ${Math.round(tl.progress() * 100)}%`;
  frames++; fpsT += dt; if (fpsT > 1) { fps = frames / fpsT; frames = 0; fpsT = 0; }
}
renderer.setAnimationLoop(frame);

// deterministic hooks for automated capture
window.__lab = {
  frozen: false,
  get fps() { return fps; },
  info: () => ({ ...renderer.info.render, triangles: renderer.info.render.triangles, parts: parts.length, gl: renderer.getContext().getParameter(renderer.getContext().VERSION) }),
  setProgress(p) { this.frozen = true; S.spin = 0.6; tl.progress(p); applyState(); renderer.render(scene, camera); },
  goto(p) {
    const y = p * (document.documentElement.scrollHeight - innerHeight);
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo(0, y);
    ScrollTrigger.update(); this.setProgress(p);
  },
  ready: true,
};
