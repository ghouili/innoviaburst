// InnoviaBurst V2 Phase 1.5 — WebGL stage for The Burst (approved boards).
// Hierarchy reproduces the Blender staging so web states match the renders:
// place (screen position, scale, user yaw) -> toThree (Blender Z-up -> three Y-up)
//   -> orient (Blender-frame quaternion, slerped per chapter) -> shift (along the axis)
//   -> toBlender (glTF Y-up -> Blender Z-up) -> model
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { buildProduct } from './product.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const C = { graphite: '#101114', ivory: '#f3f1eb', vermilion: '#ff5c35', titanium: '#92979d' };
const col = (h) => new THREE.Color(h);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const D2R = Math.PI / 180;

// Blender-frame orientations (match burst.py staging)
const qFromAxis = (x, y, z) => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(x, y, z).normalize());
const qEuler = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x * D2R, y * D2R, z * D2R, 'XYZ'));
const Q = {
  hero: qFromAxis(-0.98, -0.12, 0.12),
  spark: qEuler(52, -8, 22),
  system: qFromAxis(0.16, -0.14, 0.98),
  product: qEuler(78, -6, 30),
  impact: qEuler(62, -6, -26),
  footer: qEuler(66, -12, 20),
};
// mobile System: the stack lies horizontally so it fits a short, wide band
const Q_SYS_M = qFromAxis(-0.97, -0.08, 0.22);
// chapter keyframes 0 hero .. 5 footer
export const KEYS = [
  { fan: 1, explode: 1.15, core: 0, orbit: 0, channel: 1, q: Q.hero, prod: 0, bp: 0 },
  { fan: 0, explode: 0, core: 1, orbit: 1, channel: 0, q: Q.spark, prod: 0, bp: 0 },
  { fan: 1, explode: 1.5, core: 0, orbit: 0, channel: 1, q: Q.system, prod: 0, bp: 1 },
  { fan: 0, explode: 0, core: 1, orbit: 0.6, channel: 0, q: Q.product, prod: 1, bp: 0 },
  { fan: 0.08, explode: 0, core: 1.3, orbit: 1, channel: 0, q: Q.impact, prod: 0, bp: 0 },
  { fan: 0, explode: 0, core: 1, orbit: 1, channel: 0, q: Q.footer, prod: 0, bp: 0 },
];
// placement per breakpoint: x,y as fraction of the frame from centre, s = size
export const COMP = {
  d: [{ x: 0.23, y: 0.03, s: 1.16 }, { x: 0.21, y: 0, s: 1.0 }, { x: -0.2, y: 0.0, s: 0.8 }, { x: 0.22, y: -0.02, s: 0.001 }, { x: 0.27, y: 0.02, s: 0.9 }, { x: 0.27, y: 0.07, s: 0.78 }],
  l: [{ x: 0.22, y: 0.02, s: 1.0 }, { x: 0.23, y: 0, s: 0.9 }, { x: -0.15, y: 0, s: 0.68 }, { x: 0.2, y: -0.02, s: 0.001 }, { x: 0.28, y: 0.02, s: 0.8 }, { x: 0.28, y: 0.07, s: 0.7 }],
  t: [{ x: 0.12, y: 0.2, s: 0.86 }, { x: 0.18, y: 0.24, s: 0.72 }, { x: -0.1, y: 0.26, s: 0.5 }, { x: 0.14, y: 0.27, s: 0.001 }, { x: 0.16, y: 0.24, s: 0.72 }, { x: 0.2, y: 0.24, s: 0.6 }],
  m: null, // measured at runtime (mobile bands)
};
export const PROD_COMP = { d: { x: 0.22, y: -0.02, s: 0.74 }, l: { x: 0.2, y: -0.02, s: 0.6 }, t: { x: 0.14, y: 0.27, s: 0.5 }, m: { x: 0, y: 0.26, s: 0.62 } };

export { PARTS } from './parts.js';

function brushedTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d'); const img = g.createImageData(512, 512);
  for (let y = 0; y < 512; y++) { const row = 0.72 + Math.random() * 0.28; for (let x = 0; x < 512; x++) { const v = Math.max(0, Math.min(1, row + (Math.random() - 0.5) * 0.08)) * 255, i = (y * 512 + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; } }
  g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return t;
}
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.2, 'rgba(255,255,255,.5)'); r.addColorStop(0.55, 'rgba(255,255,255,.1)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function studio(renderer) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.BoxGeometry(40, 40, 40), new THREE.MeshBasicMaterial({ color: col('#141518'), side: THREE.BackSide })));
  const panel = (w, h, pos, k, c = '#ffffff') => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m); };
  panel(9, 5, [7, 6, 7], 3.4); panel(1.2, 14, [-9, 0, 2], 4.8); panel(0.9, 12, [9, 1, -4], 2.8); panel(12, 12, [0, 12, 0], 1.3); panel(6, 2.5, [0, 1, 12], 0.7); panel(14, 2.5, [0, -8, 5], 0.6, '#ff8a68');
  const pm = new THREE.PMREMGenerator(renderer); const t = pm.fromScene(s, 0.035).texture; pm.dispose(); return t;
}
function backdrop() {
  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { uRes: { value: new THREE.Vector2(1, 1) }, uDpr: { value: 1 }, uColor: { value: col(C.graphite) }, uTone: { value: 0 }, uFocus: { value: new THREE.Vector2() }, uFocusR: { value: 500 }, uTime: { value: 0 } },
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.9999, 1.0); }',
    fragmentShader: /* glsl */`uniform vec2 uRes; uniform float uDpr; uniform vec3 uColor; uniform float uTone; uniform vec2 uFocus; uniform float uFocusR; uniform float uTime;
      void main(){ vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr; vec2 vp = uRes / uDpr; vec3 c = uColor;
        float d = length(p - uFocus) / uFocusR; c += mix(vec3(0.012, 0.012, 0.014), vec3(0.02, 0.018, 0.014), uTone) * exp(-d * d * 1.2);
        vec2 q = p / vp - 0.5; c *= 1.0 - dot(q, q) * mix(0.5, 0.1, uTone);
        #ifndef FLAT
        float n = fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 97.0, vec2(12.9898, 78.233))) * 43758.5453); c += (n - 0.5) * 0.006;
        #endif
        gl_FragColor = vec4(max(c, 0.0), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); m.frustumCulled = false; m.renderOrder = -1000; return m;
}

// CPU renderers (no GPU, or a blocked driver): Windows "Microsoft Basic Render Driver" (WARP), SwiftShader, Mesa llvmpipe
export const SOFTWARE_GPU = /Basic Render Driver|SwiftShader|llvmpipe|Software|WARP/i;
// the renderer name is read from a throwaway context, so the real one can be created without antialiasing on a CPU renderer
export function probeGpu() {
  try {
    const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl'); if (!gl) return '';
    const d = gl.getExtension('WEBGL_debug_renderer_info'); const r = d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext(); return String(r || '');
  } catch (e) { return ''; }
}
// tiers, best first. A session only ever moves down this list (the choice is kept in sessionStorage).
//   high  full materials, glass transmission, device pixel ratio up to 1.75
//   low   no transmission pass, pixel ratio 1
//   soft  CPU rendering: 0.75 render scale, no antialiasing, no clearcoat or anisotropy, one light, nothing plays by itself
const TIERS = ['high', 'low', 'soft'];
const TIER_KEY = 'ib-tier';
const savedTier = () => { try { const t = sessionStorage.getItem(TIER_KEY); return TIERS.includes(t) ? t : null; } catch (e) { return null; } };

export class BurstStage {
  constructor(canvas, { variant = '1', reduced = false, quality = null } = {}) {
    this.variant = /^[123]$/.test(variant) ? variant : '1'; this.reduced = reduced; this.userReduced = reduced;
    this.gpu = probeGpu() || 'unknown';
    const software = SOFTWARE_GPU.test(this.gpu);
    let tier = TIERS.includes(quality) ? quality : software ? 'soft' : 'high';
    this.forcedTier = TIERS.includes(quality); // ?q=high|low|soft (QA): the frame guard leaves a forced tier alone
    if (!TIERS.includes(quality)) { const s = savedTier(); if (s && TIERS.indexOf(s) > TIERS.indexOf(tier)) tier = s; } // a tier this session already stepped down to
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: tier !== 'soft', alpha: false, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.AgXToneMapping; this.renderer.toneMappingExposure = 1.2;
    this.tier = tier; this.software = software; this.scaleSteps = 0;
    this.dpr = tier === 'soft' ? 0.75 : tier === 'low' ? 1 : Math.min(devicePixelRatio || 1, 1.75);
    if (tier === 'soft') this.reduced = true; // a CPU renderer cannot afford idle motion: the object moves only when the visitor does
    this.active = true; this.renderCount = 0;
    this.scene = new THREE.Scene(); this.scene.environment = studio(this.renderer);
    this.camera = new THREE.PerspectiveCamera(20, 1, 0.1, 200); this.camera.filmGauge = 36; this.camera.setFocalLength(70);
    this.key = new THREE.DirectionalLight('#ffffff', 1.5); this.key.position.set(5, 6, 6); this.scene.add(this.key);
    this.bg = backdrop(); this.scene.add(this.bg);
    // hierarchy
    this.place = new THREE.Group(); this.scene.add(this.place);
    this.toThree = new THREE.Group(); this.toThree.rotation.x = -Math.PI / 2; this.place.add(this.toThree);
    this.orient = new THREE.Group(); this.toThree.add(this.orient);
    this.shift = new THREE.Group(); this.orient.add(this.shift);
    this.toBlender = new THREE.Group(); this.toBlender.rotation.x = Math.PI / 2; this.shift.add(this.toBlender);
    this.inner = [0, 1].map(() => { const l = new THREE.PointLight(col('#ff6a3d'), 0, 6, 2); this.shift.add(l); return l; });
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: col(C.vermilion), blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true, toneMapped: false }));
    this.glow.renderOrder = 10; this.scene.add(this.glow);
    // warm bounce from below, as if the vermilion core lit the floor (dark theme mostly)
    this.bounce = new THREE.PointLight(col('#ff6a3d'), 0, 0, 2); this.scene.add(this.bounce);
    this.lamLight = col('#aeb3b9'); this.lamDark = col('#c6cbd1');
    this.product = null;
    this.target = { fan: 0, explode: 0, core: 1, orbit: 1, channel: 0, prod: 0, bp: 0, x: 0, y: 0, s: 1, px: 0, py: 0, ps: 1, turn: 0, pturn: 0, build: 1 };
    this.scrollTurn = 0; this.prodTurn = 0; this.prodBuild = 1; this.auto = null;
    this.cur = { ...this.target }; this.qTarget = Q.hero.clone(); this.qCur = Q.hero.clone();
    this.intro = reduced ? 1 : 0; this.userYaw = 0; this.yawVel = 0; this.userTilt = 0; this.pointer = new THREE.Vector2(); this.tilt = new THREE.Vector2();
    this.theme = 'dark'; this.toneCur = 0; this.hover = null; this.focus = null; this.lamellae = []; this.hub = {}; this.energy = {}; this.openBias = 0;
    this.raycaster = new THREE.Raycaster(); this.timer = new THREE.Timer(); this.timer.connect?.(document); this.frameTimes = []; this.lowPowerSteps = 0;
  }

  async load(base = '') {
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    // Extensionless URL, served as model/gltf-binary (nginx.prod.conf, location ^~ /models/). Download managers
    // such as IDM take over a request that looks like a file download (a .glb name, or application/octet-stream),
    // which opened a download window on the home page; this one looks like neither.
    const gltf = await loader.loadAsync(`${base}/models/burst-${this.variant}`);
    const brushed = brushedTexture(); const tl = new THREE.TextureLoader();
    const mask = (f) => { const t = tl.load(`${base}/tex/${f}`, () => { this.active = true; this.awakeUntil = performance.now() + 600; }); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
    const mats = {
      lamella: new THREE.MeshPhysicalMaterial({ color: col('#aeb3b9'), metalness: 1, roughness: 0.27, envMapIntensity: 1.25, emissive: 0x000000 }),
      lamellaDark: new THREE.MeshPhysicalMaterial({ color: col('#34363c'), metalness: 1, roughness: 0.34, clearcoat: 0.3, emissive: 0x000000 }),
      // judge's verdict: borrow 03's contrast. Faces turned away from the key light fall to graphite, so the silhouette holds on ivory
      _shadeHook: null,
      SplitBand: new THREE.MeshPhysicalMaterial({ color: col('#5d6168'), metalness: 1, roughness: 0.38, envMapIntensity: 0.75, roughnessMap: brushed, anisotropy: 0.8, anisotropyRotation: Math.PI / 2, emissive: 0x000000 }),
      PerforatedBand: new THREE.MeshPhysicalMaterial({ color: col('#aab0b6'), metalness: 1, roughness: 0.3, map: mask('perforated.png'), alphaTest: 0.5, side: THREE.DoubleSide, emissive: 0x000000 }),
      SlottedRing: new THREE.MeshPhysicalMaterial({ color: col('#3d4046'), metalness: 1, roughness: 0.34, map: mask('slotted.png'), alphaTest: 0.5, side: THREE.DoubleSide, emissive: 0x000000 }),
      Core: new THREE.MeshPhysicalMaterial({ color: col('#2b2d32'), metalness: 1, roughness: 0.4, clearcoat: 0.4, emissive: 0x000000 }),
      Glass: new THREE.MeshPhysicalMaterial({ color: col('#ffffff'), metalness: 0, roughness: 0.03, transmission: 1, thickness: 0.3, ior: 1.47, emissive: 0x000000 }),
      Vermilion: new THREE.MeshBasicMaterial({ color: col(C.vermilion).multiplyScalar(1.35), toneMapped: false, transparent: true }),
      CoreEnergy: new THREE.MeshBasicMaterial({ color: col('#ff5124').multiplyScalar(0.9), toneMapped: false, transparent: true }),
    };
    this.mats = mats;
    mats.lamella.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float k = smoothstep(-0.35, 0.55, dot(normal, normalize(vec3(-0.35, 0.6, 0.72)))); diffuseColor.rgb *= mix(0.32, 1.0, k); }`); };
    mats.lamella.customProgramCacheKey = () => 'lamella-shade';
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return; const u = o.userData || {}; const role = u.role; const name = o.name.replace(/_\d+$/, '');
      if (role === 'lamella') { o.material = u.material === 'Graphite' ? mats.lamellaDark : mats.lamella; this.lamellae.push(o); o.userData.cat = 'fan'; }
      else if (role === 'hub') { const key = o.name.split('.')[0]; o.material = mats[key] || mats.Core; this.hub[key] = { obj: o, rest: o.position.clone(), restS: o.scale.x, exp: new THREE.Vector3().fromArray(u.explode), es: u.exp_scale }; o.userData.cat = key; }
      else if (role === 'core_glow') { o.material = mats.Vermilion; o.userData.cat = 'Core'; }
      // the engineering core is an unnamed mesh under the Core node: give it the Core material so it can be anchored, picked and highlighted
      else if (!role && o.parent?.userData?.role === 'hub' && /^Core/.test(o.parent.name)) { o.material = mats.Core; o.userData.cat = 'Core'; this.coreMesh = o; }
      else if (role === 'energy_core') { o.material = mats.CoreEnergy; this.energy.core = o; }
      else if (role === 'orbit') { o.material = mats.Vermilion.clone(); (this.energy.orbits ||= []).push({ obj: o, s: o.scale.clone() }); }
      else if (role === 'channel') { o.material = mats.Vermilion.clone(); this.energy.channel = { obj: o, s: o.scale.clone() }; }
    });
    this.toBlender.add(gltf.scene);
    this.mergeLamellae();
    // energy arcs in the gaps of the exploded hub (debate round 2: make the vermilion read without bloom)
    this.arcs = [];
    const chain = ['SplitBand', 'PerforatedBand', 'SlottedRing', 'Core'].map((k) => this.hub[k]).filter(Boolean);
    const rad = (h) => { h.obj.geometry?.computeBoundingBox?.(); const bb = h.obj.geometry?.boundingBox; return bb ? Math.max(bb.max.x, bb.max.z) : 1.5; };
    for (let k = 0; k < chain.length - 1; k++) {
      const a = chain[k], b = chain[k + 1];
      const arcMat = mats.Vermilion.clone(); arcMat.transparent = true; arcMat.depthWrite = false;
      const arc = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 6, 96, 2.4 - k * 0.3), arcMat);
      arc.rotation.x = Math.PI / 2; a.obj.parent.add(arc);
      this.arcs.push({ arc, a, b, ra: rad(a), rb: rad(b), spin: 0.5 + k * 0.35, ph: k * 2.1 });
    }
    this.pickables = [...this.lamellae, ...Object.values(this.hub).map((h) => h.obj), ...(this.coreMesh ? [this.coreMesh] : [])];
    this.product = buildProduct(THREE, { mats, theme: this.theme });
    this.scene.add(this.product.group);
    this.applyTier();
    this.ready = true; this.awakeUntil = performance.now() + 3000;
  }

  // Bring materials and lights in line with the current tier. Safe to call again after a step down.
  applyTier() {
    const m = this.mats; if (!m) return;
    if (this.tier !== 'high' && m.Glass.transmission > 0) {
      // no transmission pass: an opaque dark lens with a clearcoat reads as glass; a pale see-through disc did not
      Object.assign(m.Glass, { transmission: 0, thickness: 0, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.5 }); m.Glass.color.set('#15161a'); m.Glass.needsUpdate = true;
    }
    if (this.tier === 'soft' && !this.softApplied) {
      this.softApplied = true; this.reduced = true; this.intro = 1;
      // cheaper shading everywhere: no clearcoat, no anisotropy, no extra lights
      this.scene.traverse((o) => { for (const mat of (Array.isArray(o.material) ? o.material : o.material ? [o.material] : [])) {
        if (!mat.isMeshPhysicalMaterial) continue;
        if (mat.clearcoat || mat.anisotropy) { mat.clearcoat = 0; mat.anisotropy = 0; mat.needsUpdate = true; }
      } });
      this.bounce.visible = false; // the warm inner lights stay: without them the object loses its colour
      this.product?.setLowPower?.();
      this.bg.material.defines = { ...(this.bg.material.defines || {}), FLAT: 1 }; this.bg.material.needsUpdate = true;
    }
  }
  // One step down the quality ladder, then smaller render scales. Returns false when there is nothing left to drop.
  stepDown() {
    if (this.forcedTier) return false;
    const i = TIERS.indexOf(this.tier);
    if (i < TIERS.length - 1) { this.tier = TIERS[i + 1]; this.dpr = this.tier === 'soft' ? 0.75 : Math.min(this.dpr, 1); }
    else if (this.dpr > 0.5) { this.dpr = Math.max(0.5, +(this.dpr - 0.125).toFixed(3)); this.scaleSteps++; }
    else return false;
    try { sessionStorage.setItem(TIER_KEY, this.tier); } catch (e) {}
    this.lowPowerSteps++; this.applyTier(); if (this.w) this.resize(this.w, this.h); this.active = true; return true;
  }

  setTheme(theme) { this.theme = theme; if (this.product) this.product.setTheme(theme); }

  setChapter(c, bp, dyn) {
    const i = Math.min(4, Math.floor(c)), f = c - i, j = Math.min(5, i + 1); const A = KEYS[i], B = KEYS[j];
    for (const k of ['fan', 'explode', 'core', 'orbit', 'channel', 'prod', 'bp']) this.target[k] = A[k] + (B[k] - A[k]) * f;
    const mob = bp === 'm', qa = mob && i === 2 ? Q_SYS_M : A.q, qb = mob && j === 2 ? Q_SYS_M : B.q;
    if (mob) this.target.explode = Math.min(this.target.explode, 1.0);
    // geometry, placement and orientation all start with the first pixel of a move
    const g = smooth(0, 1, f);
    this.qTarget.copy(qa).slerp(qb, g);
    this.target.turn = this.scrollTurn; this.target.pturn = this.prodTurn; this.target.build = this.prodBuild;
    const comp = (bp === 'm' && dyn) ? dyn : this.fitted(bp); const ca = comp[i], cb = comp[j];
    // hand-off with the product: the Burst has folded away before the model starts to build, and returns only after it has gone
    const sf = j === 3 && i === 2 ? smooth(0, 0.4, f) : i === 3 ? smooth(0.6, 1, f) : f;
    this.target.x = ca.x + (cb.x - ca.x) * g; this.target.y = ca.y + (cb.y - ca.y) * g; this.target.s = ca.s + (cb.s - ca.s) * sf;
    const pc = (bp === 'm' && dyn && dyn.product) ? dyn.product : this.fitted(bp).product;
    this.target.px = pc.x; this.target.py = pc.y; this.target.ps = pc.s;
    this.chapter = c;
  }
  snap() { Object.assign(this.cur, this.target); this.qCur.copy(this.qTarget); }
  setPointer(x, y) { this.pointer.set(x, y); }
  nudgeYaw(v) { this.yawVel += v; }

  // Placement for a breakpoint. The tablet composition lifts the object into the top of a tall screen; on a
  // short, wide one (landscape phones, small tablets) that puts it under the header, or off screen once the
  // System stack explodes. There each chapter keeps its x, is shrunk to fit and is centred below the header.
  fitted(bp) {
    const base = Object.assign([...COMP[bp]], { product: PROD_COMP[bp] });
    const w = this.w || innerWidth, h = this.h || innerHeight;
    if (bp !== 't' || h >= 600 || w <= h) return base;
    const key = `${w}x${h}`; if (this._fit?.key === key) return this._fit.comp;
    const m = Math.min(w, h), head = 72, room = h - head - 20;
    const fit = (c, spread) => {
      if (c.s < 0.01) return { ...c };
      const k = 0.3 * m * spread, s = Math.min(c.s, room / 2 / k), R = s * k;
      const cy = Math.min(Math.max((0.5 - c.y) * h, head + 10 + R), h - 10 - R);
      return { x: c.x, y: 0.5 - cy / h, s };
    };
    const comp = Object.assign(base.map((c, i) => fit(c, 1 + 0.35 * KEYS[i].explode)), { product: fit(PROD_COMP.t, 1.25) });
    // System: its copy and parts list fill the right of a short screen, so the exploded stack goes to the free
    // left column, sized to that column
    { const col = w * 0.34, k = 0.3 * m * (1 + 0.35 * KEYS[2].explode), s = Math.min(comp[2].s, (col / 2 - 12) / k);
      comp[2] = { x: col / 2 / w - 0.5, y: 0.5 - (head + (h - head) / 2) / h, s }; }
    this._fit = { key, comp }; return comp;
  }

  // After a lost WebGL context three.js uploads buffers and textures again by itself, but the studio environment
  // was rendered on the GPU (PMREM) and is gone: without a new one the titanium renders almost black.
  restoreContext() {
    const old = this.scene.environment; this.scene.environment = studio(this.renderer); old?.dispose?.();
    this.active = true; this.awakeUntil = performance.now() + 800;
  }

  resize(w, h) {
    this.w = w; this.h = h; this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.setFocalLength(70 * Math.min(1, (w / h) / 1.5) ** 0.0); this.camera.updateProjectionMatrix();
    const d = 14; this.camera.position.set(0, d * Math.sin(10 * D2R), d * Math.cos(10 * D2R)); this.camera.lookAt(0, 0, 0);
    const vh = 2 * d * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)); this.view = { h: vh, w: vh * this.camera.aspect };
    const u = this.bg.material.uniforms; u.uRes.value.set(w * this.dpr, h * this.dpr); u.uDpr.value = this.dpr;
  }

  apply(dt, t) {
    const c = this.cur, T = this.target, k = this.reduced ? 12 : 9;
    for (const key in T) c[key] = damp(c[key], T[key], key === 'x' || key === 'y' ? (this.reduced ? 12 : 8) : k, dt);
    this.qCur.slerp(this.qTarget, 1 - Math.exp(-(this.reduced ? 12 : 8) * dt));
    // intro: spark ignites, torus unfolds into the hero burst
    const I = this.intro; const unfold = this.reduced ? 1 : smooth(0.28, 1, I);
    const fan = Math.min(1, Math.max(0, (this.chapter < 0.5 ? c.fan * unfold : c.fan) + this.openBias));
    const ex = this.chapter < 0.5 ? c.explode * unfold : c.explode;
    // user rotation
    this.userYaw += this.yawVel * dt; this.yawVel *= Math.exp(-dt * 3.2); if (!this.dragging && !this.reduced) this.userYaw *= Math.exp(-dt * 0.35);
    this.tilt.x = damp(this.tilt.x, this.pointer.x, 3, dt); this.tilt.y = damp(this.tilt.y, this.pointer.y, 3, dt);
    const idle = this.reduced ? 0 : Math.sin(t * 0.3) * 0.05;
    this.place.rotation.set(this.tilt.y * 0.16 + this.userTilt, this.userYaw + this.tilt.x * 0.28 + idle + c.turn, 0, 'YXZ');
    this.orient.quaternion.copy(this.qCur);
    this.shift.position.set(0, 0, 0.55 * ex - 0.1 * fan);
    const exC = Math.min(1, ex);
    const R0 = 2.4; const size = c.s * 0.3 * Math.min(this.view.w, this.view.h) / R0 * (this.reduced ? 1 : 0.6 + 0.4 * smooth(0, 0.5, I));
    this.place.scale.setScalar(size); this.place.visible = c.s > 0.1 && !(T.prod > 0.5 && c.s < 0.42); // on the way to the product the Burst leaves while it is still large: no small copy lingers beside the model // the Burst steps aside in the Product chapter: stop drawing it
    this.place.position.set(c.x * this.view.w, c.y * this.view.h, 0);
    // parts
    for (const m of this.lamellae) { if (m.morphTargetInfluences) m.morphTargetInfluences[0] = fan; }
    if (this.lamellaAnchor?.morphTargetInfluences) this.lamellaAnchor.morphTargetInfluences[0] = fan;
    for (const key in this.hub) { const h = this.hub[key]; h.obj.position.copy(h.rest).addScaledVector(h.exp, ex); h.obj.scale.setScalar(h.restS * (1 + (h.es - 1) * Math.min(1, ex))); }
    for (const r of this.arcs || []) {
      const pa = r.a.obj.position, pb = r.b.obj.position, sa = r.a.obj.scale.x * r.ra, sb = r.b.obj.scale.x * r.rb;
      r.arc.position.set(0, (pa.y + pb.y) / 2, 0); r.arc.scale.setScalar((sa + sb) / 2 * 0.98);
      r.arc.rotation.z = r.ph + (this.reduced ? 0 : t * r.spin); r.arc.material.opacity = smooth(0.25, 0.7, exC) * 0.95; r.arc.visible = exC > 0.2;
    }
    const ign = this.reduced ? 1 : smooth(0.02, 0.2, I), flash = this.reduced ? 0 : Math.exp(-Math.pow((I - 0.14) / 0.05, 2)) * 1.6;
    const pulse = this.reduced ? 1 : 1 + Math.sin(t * 2.2) * 0.07;
    if (this.energy.core) { const s = Math.max(0.001, (1 - exC) * Math.min(1, c.core + flash)); this.energy.core.scale.setScalar(s); this.mats.CoreEnergy.opacity = Math.min(1, (0.6 + 0.4 * c.core) * ign) * pulse; }
    for (const o of this.energy.orbits || []) { o.obj.visible = c.orbit > 0.02; this.mats.Vermilion.opacity = 1; o.obj.scale.copy(o.s).multiplyScalar(0.92 + 0.08 * c.orbit); o.obj.material.opacity = c.orbit; }
    if (this.energy.orbits) this.energy.orbits.forEach((o, i) => { o.obj.rotation.z += dt * (0.12 + 0.05 * i) * (this.reduced ? 0 : 1); });
    if (this.energy.channel) { const ch = this.energy.channel; ch.obj.visible = c.channel * ex > 0.02; ch.obj.material.opacity = Math.min(1, c.channel * ex * 1.4); }
    const dk = 1 - this.toneCur; // 1 on graphite, 0 on ivory
    this.inner.forEach((l, i) => { l.position.set(0, 0, i ? -1.1 : -0.4); l.intensity = (14 + 9 * dk) * ex * pulse; });
    // dark theme: brighter titanium and a warm floor bounce under the object
    if (this.mats.lamella) { this.mats.lamella.color.copy(this.lamLight).lerp(this.lamDark, dk); this.mats.lamella.envMapIntensity = 1.25 + 0.3 * dk; }
    this.bounce.position.set(c.x * this.view.w, c.y * this.view.h - size * R0 * 1.25, size * R0 * 0.9); this.bounce.intensity = (0.8 + 5 * dk) * Math.min(1, c.s) * size * size;
    // highlight
    const hiCat = this.focus || this.hover || this.auto;
    for (const key of ['lamella', 'SplitBand', 'PerforatedBand', 'SlottedRing', 'Core', 'Glass']) {
      const m = this.mats[key]; if (!m || !m.emissive) continue; const cat = key === 'lamella' ? 'fan' : key;
      m.userData.hl = damp(m.userData.hl || 0, hiCat === cat ? 0.28 : 0, 10, dt); m.emissive.copy(col(C.vermilion)).multiplyScalar(m.userData.hl);
    }
    // glow at the heart of the sculpture
    this.toBlender.updateMatrixWorld(true);
    const centre = new THREE.Vector3(0, 0, 0).applyMatrix4(this.toBlender.matrixWorld);
    this.glow.position.copy(centre); const gs = size * R0 * (0.75 + 0.5 * (1 - ex)) * (c.core * ign + flash * 0.6);
    this.glow.scale.setScalar(Math.max(0.001, gs)); const light = this.toneCur > 0.5;
    this.glow.material.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending; this.glow.material.opacity = Math.min(0.9, (light ? 0.16 : 0.28) * c.core * (1 - exC) * pulse);
    // product blueprint
    if (this.product) {
      const fi = this.product.focusInfo(), push = this.reduced ? fi.amt : fi.amt; // inspect: lean in toward the selected part
      const lean = { interface: 0.22, dataflow: 0.05, workflow: -0.26 }[fi.id] || 0;
      const pg = this.product.group; const ps = c.ps * 0.3 * Math.min(this.view.w, this.view.h) / 2.0 * (1 + (0.14 - 0.08 * this.product.explodeAmount()) * push);
      this.product.setPointer(this.tilt.x * 2, this.tilt.y * 2);
      pg.position.set(c.px * this.view.w, c.py * this.view.h, 0); pg.scale.setScalar(ps); pg.rotation.y = -0.62 + lean * push + this.tilt.x * 0.38 + this.userYaw * 0.5 + c.pturn; pg.rotation.x = 0.36 + this.tilt.y * 0.14 + this.userTilt * 0.5;
      this.product.update(Math.min(c.build, smooth(0.45, 1, c.prod)), t, dt, this.reduced); // scroll builds it; the chapter value still dissolves it on the way out
    }
    // backdrop
    const u = this.bg.material.uniforms; u.uTime.value = t; this.toneCur = damp(this.toneCur, this.theme === 'light' ? 1 : 0, 8, dt);
    u.uColor.value.copy(col(C.graphite)).lerp(col(C.ivory), this.toneCur); u.uTone.value = this.toneCur;
    const sc = this.project(centre); u.uFocus.value.set(sc.x, sc.y); u.uFocusR.value = Math.max(300, size * R0 / this.view.h * this.h * 1.6);
    this.scene.environmentIntensity = 1 + this.toneCur * 0.1; this.key.intensity = 1.7 - this.toneCur * 0.5;
    this.sizeWorld = size * R0; this.centre = centre;
  }

  project(v) { const p = v.clone().project(this.camera); return { x: (p.x * 0.5 + 0.5) * this.w, y: (-p.y * 0.5 + 0.5) * this.h, z: p.z }; }
  screenRadius() { const a = this.project(this.centre); const b = this.project(this.centre.clone().add(new THREE.Vector3(this.sizeWorld, 0, 0))); return { cx: a.x, cy: a.y, r: Math.abs(b.x - a.x) }; }
  anchor(id) {
    let obj = id === 'fan' ? (this.lamellaAnchor || this.lamellae[Math.floor(this.lamellae.length * 0.5)]) : id === 'Core' ? (this.hub.Core?.obj || this.coreMesh) : this.hub[id]?.obj; if (!obj) return null;
    obj.geometry.computeBoundingSphere(); const v = obj.geometry.boundingSphere.center.clone();
    if (id === 'fan' && obj.morphTargetInfluences) { /* fan petal tip approximated by bounding centre of the morphed state */ }
    v.applyMatrix4(obj.matrixWorld); return { world: v, screen: this.project(v) };
  }
  productAnchors() { return this.product ? this.product.anchors().map((a) => ({ ...a, screen: this.project(a.world) })) : []; }
  pick(x, y) {
    if (!this.ready) return null; const ndc = new THREE.Vector2((x / this.w) * 2 - 1, -(y / this.h) * 2 + 1); this.raycaster.setFromCamera(ndc, this.camera);
    const hit = this.raycaster.intersectObjects(this.pickables, false)[0]; return hit ? hit.object.userData.cat : null;
  }
  // 40 blades -> one mesh per material, morph target kept, so the unfold still works (40 draw calls -> 1 or 2)
  mergeLamellae() {
    const src = this.lamellae.filter((m) => m.geometry.morphAttributes.position?.length); if (src.length < 2) { this.lamellaMeshes = this.lamellae; return; }
    const toFloat = (attr) => { const a = new Float32Array(attr.count * attr.itemSize); for (let i = 0; i < attr.count; i++) for (let k = 0; k < attr.itemSize; k++) a[i * attr.itemSize + k] = attr.getComponent(i, k); return new THREE.BufferAttribute(a, attr.itemSize); };
    const byMat = new Map();
    for (const m of src) {
      m.updateMatrix(); const s = m.scale.x, t = m.position; const g = new THREE.BufferGeometry();
      const pos = toFloat(m.geometry.attributes.position); for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) * s + t.x, pos.getY(i) * s + t.y, pos.getZ(i) * s + t.z);
      g.setAttribute('position', pos); g.setAttribute('normal', toFloat(m.geometry.attributes.normal));
      if (m.geometry.attributes.uv) g.setAttribute('uv', toFloat(m.geometry.attributes.uv));
      if (m.geometry.index) g.setIndex(Array.from(m.geometry.index.array));
      const mp = toFloat(m.geometry.morphAttributes.position[0]); for (let i = 0; i < mp.count; i++) mp.setXYZ(i, mp.getX(i) * s, mp.getY(i) * s, mp.getZ(i) * s);
      g.morphAttributes.position = [mp]; if (m.geometry.morphAttributes.normal) g.morphAttributes.normal = [toFloat(m.geometry.morphAttributes.normal[0])];
      g.morphTargetsRelative = m.geometry.morphTargetsRelative;
      if (!byMat.has(m.material)) byMat.set(m.material, { parent: m.parent, geos: [] }); byMat.get(m.material).geos.push(g);
    }
    const merged = [];
    for (const [mat, { parent, geos }] of byMat) {
      const geo = mergeGeometries(geos, false); geos.forEach((g) => g.dispose()); if (!geo) continue;
      geo.morphTargetsRelative = geos[0].morphTargetsRelative; geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, mat); mesh.updateMorphTargets(); mesh.userData.cat = 'fan'; mesh.frustumCulled = false; parent.add(mesh); merged.push(mesh);
    }
    if (!merged.length) { this.lamellaMeshes = this.lamellae; return; }
    // originals stay in the graph, hidden, so the A.01 callout keeps a real anchor
    for (const m of src) m.visible = false;
    this.lamellaMeshes = merged; this.lamellae = [...merged, ...this.lamellae.filter((m) => !src.includes(m))]; this.lamellaAnchor = src[Math.floor(src.length * 0.5)];
  }
  pickProduct(x, y) {
    if (!this.ready || !this.product || this.cur.prod < 0.5) return null; const ndc = new THREE.Vector2((x / this.w) * 2 - 1, -(y / this.h) * 2 + 1); this.raycaster.setFromCamera(ndc, this.camera);
    return this.product.pick(this.raycaster);
  }
  render() {
    const t0 = performance.now(); this.timer.update(); const dt = Math.min(this.timer.getDelta(), 0.05), t = this.timer.getElapsed();
    if (this.ready) { this.apply(dt, t); this.active = this.moving() || t0 < (this.awakeUntil || 0); } this.renderer.render(this.scene, this.camera); this.renderCount++;
  }
  // Is anything still on its way to its target? With idle motion on (no reduced motion, GPU tiers) the answer is always yes.
  moving() {
    if (!this.reduced) return true;
    const c = this.cur, T = this.target; for (const k in T) if (Math.abs(c[k] - T[k]) > 0.0015) return true;
    if (this.qCur.angleTo(this.qTarget) > 0.002 || Math.abs(this.yawVel) > 0.01 || this.dragging) return true;
    if (Math.abs(this.tilt.x - this.pointer.x) > 0.004 || Math.abs(this.tilt.y - this.pointer.y) > 0.004) return true;
    if (Math.abs(this.toneCur - (this.theme === 'light' ? 1 : 0)) > 0.004 || this.intro < 1) return true;
    const hiCat = this.focus || this.hover || this.auto;
    for (const key of ['lamella', 'SplitBand', 'PerforatedBand', 'SlottedRing', 'Core', 'Glass']) { const m = this.mats[key]; if (m && Math.abs((m.userData.hl || 0) - (hiCat === (key === 'lamella' ? 'fan' : key) ? 0.28 : 0)) > 0.004) return true; }
    if (this.openBias !== this._ob) { this._ob = this.openBias; return true; }
    return !!this.product?.moving?.();
  }
}
