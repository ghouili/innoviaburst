// InnoviaBurst V2 — WebGL stage: studio environment, surface backdrop, sculpture choreography.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const lin = (hex) => new THREE.Color(hex); // three converts hex (sRGB) to linear working space
const PALETTE = { graphite: '#101114', ivory: '#f3f1eb', vermilion: '#ff5c35', titanium: '#92979d' };

// semantic part categories (by material) used by the Living Blueprint layer
export const CATEGORIES = [
  { id: 'core', mat: 'Spark', t: 'Core', d: 'The decision your product makes' },
  { id: 'interface', mat: 'Glass', t: 'Interface', d: 'Web, mobile, copilot' },
  { id: 'automation', mat: 'Titanium', t: 'Automation', d: 'Workflows and AI agents' },
  { id: 'architecture', mat: 'Graphite', t: 'Architecture', d: 'APIs and integrations' },
  { id: 'foundation', mat: 'Ceramic', t: 'Foundation', d: 'Data, hosting, EU residency' },
  { id: 'compliance', mat: 'Vermilion', t: 'Compliance', d: 'GDPR and EU AI Act ready' },
];

// per-variant orientation + chapter rotations [rx, ry] for chapters 0..5
const VARIANTS = {
  A: { base: [0, 0, 0], rot: [[0.18, -0.35], [0.55, 0], [0.12, 0.6], [0.14, -0.4], [0.1, 0.25], [0.16, -0.5]] },
  B: { base: [Math.PI / 2, 0, 0], rot: [[-0.25, -0.35], [-0.05, 0], [-0.5, 0.9], [-0.2, -0.45], [-0.12, 0.15], [-0.3, -0.5]] },
  C: { base: [Math.PI / 2, 0, 0], rot: [[-0.28, -0.5], [0, 0], [-0.32, 1.0], [-0.22, -0.55], [-0.12, 0.25], [-0.3, -0.6]] },
};
// chapter keyframes: 0 hero, 1 spark, 2 system, 3 product, 4 impact, 5 footer
const KEYS = [
  { explode: 0, open: 0.45, burst: 0, spark: 0.9, grid: 0 },
  { explode: 0, open: 0.0, burst: 0, spark: 1.7, grid: 0.18 },
  { explode: 1, open: 0.5, burst: 0, spark: 1.0, grid: 1 },
  { explode: 0, open: -1, burst: 0, spark: 0.6, grid: 0 }, // open -1 = follow aperture control
  { explode: 0.1, open: 1, burst: 1, spark: 1.3, grid: 0 },
  { explode: 0, open: 0.35, burst: 0, spark: 1.0, grid: 0 },
];
// compositions per breakpoint: x/y as fraction of visible frame from centre, s = size
export const COMPOSITIONS = {
  d: [{ x: 0.21, y: -0.01, s: 1.14 }, { x: 0.19, y: 0, s: 1.22 }, { x: -0.19, y: 0, s: 0.92 }, { x: 0.21, y: 0, s: 1.0 }, { x: 0.22, y: 0.13, s: 0.66 }, { x: 0.26, y: 0.12, s: 0.7 }],
  l: [{ x: 0.24, y: -0.01, s: 0.9 }, { x: 0.22, y: 0, s: 1.0 }, { x: -0.2, y: 0, s: 0.78 }, { x: 0.24, y: 0, s: 0.86 }, { x: 0.24, y: 0.06, s: 0.66 }, { x: 0.27, y: 0.1, s: 0.6 }],
  t: [{ x: 0.12, y: 0.19, s: 0.82 }, { x: 0.25, y: 0.29, s: 0.6 }, { x: -0.3, y: 0.0, s: 0.52 }, { x: 0.26, y: 0.27, s: 0.62 }, { x: 0.18, y: 0.24, s: 0.7 }, { x: 0.2, y: 0.24, s: 0.6 }],
  m: [{ x: 0, y: 0.24, s: 0.64 }, { x: 0, y: 0.26, s: 0.72 }, { x: 0, y: 0.31, s: 0.56 }, { x: 0, y: 0.31, s: 0.52 }, { x: 0, y: 0.3, s: 0.56 }, { x: 0, y: 0.3, s: 0.46 }],
};

// per-segment horizontal travel window [start, end] in segment progress
const TRAVEL = { 1: [0.35, 1], 2: [0.6, 1], 3: [0.3, 1], 4: [0.4, 1] };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

function brushedTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d'); const img = g.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    const row = 0.72 + Math.random() * 0.28;
    for (let x = 0; x < 512; x++) {
      const v = Math.max(0, Math.min(1, row + (Math.random() - 0.5) * 0.08)) * 255, i = (y * 512 + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 6); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4;
  return t;
}

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.18, 'rgba(255,255,255,0.55)'); r.addColorStop(0.5, 'rgba(255,255,255,0.12)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function studioEnvironment(renderer) {
  // "lightformer" studio: dark room + emissive softboxes, baked to PMREM.
  const s = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(40, 40, 40), new THREE.MeshBasicMaterial({ color: lin('#141518'), side: THREE.BackSide }));
  s.add(room);
  const panel = (w, h, pos, intensity, color = '#ffffff') => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: lin(color).multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m); return m;
  };
  panel(9, 5, [7, 6, 7], 3.2);            // key softbox
  panel(1.2, 14, [-9, 0, 2], 4.5);        // left strip
  panel(0.9, 12, [9, 1, -4], 2.6);        // right rim strip
  panel(12, 12, [0, 12, 0], 1.3);         // top
  panel(6, 2.5, [0, 1, 12], 0.6);         // front fill
  panel(14, 2.5, [0, -8, 5], 0.55, '#ff8a68'); // warm floor bounce (brand)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(s, 0.035).texture; pmrem.dispose();
  return tex;
}

function backdrop() {
  // Paints the page surfaces (graphite / ivory) with hard edges taken from the DOM
  // section rects, plus a soft key glow, blueprint grid and film grain. Living in
  // the scene means the glass refracts the right colour.
  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: {
      uRes: { value: new THREE.Vector2(1, 1) }, uDpr: { value: 1 },
      uRects: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uCount: { value: 0 },
      uDark: { value: lin(PALETTE.graphite) }, uLight: { value: lin(PALETTE.ivory) },
      uFocus: { value: new THREE.Vector2(0, 0) }, uFocusR: { value: 400 }, uGrid: { value: 0 }, uTime: { value: 0 },
    },
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.9999, 1.0); }',
    fragmentShader: /* glsl */`
      uniform vec2 uRes; uniform float uDpr; uniform vec4 uRects[8]; uniform int uCount;
      uniform vec3 uDark; uniform vec3 uLight; uniform vec2 uFocus; uniform float uFocusR; uniform float uGrid; uniform float uTime;
      float toneAt(float y){ float t = 0.0; for (int i = 0; i < 8; i++) { if (i < uCount) { vec4 r = uRects[i]; if (y >= r.x && y < r.y) t = r.z; } } return t; }
      void main(){
        vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;
        vec2 vp = uRes / uDpr;
        float tone = toneAt(p.y);
        vec3 col = mix(uDark, uLight, tone);
        float d = length(p - uFocus) / uFocusR;
        float spot = exp(-d * d * 1.25);
        col += mix(vec3(0.010, 0.0105, 0.012), vec3(0.018, 0.016, 0.012), tone) * spot;
        vec2 q = p / vp - 0.5;
        float vig = 1.0 - dot(q, q) * mix(0.55, 0.12, tone);
        col *= vig;
        if (uGrid > 0.001) {
          float s = 40.0; vec2 o = p - uFocus;
          vec2 g = abs(fract(o / s + 0.5) - 0.5) * s;
          vec2 G = abs(fract(o / (s * 4.0) + 0.5) - 0.5) * s * 4.0;
          float minor = 1.0 - smoothstep(0.0, 1.0, min(g.x, g.y));
          float major = 1.0 - smoothstep(0.0, 1.2, min(G.x, G.y));
          float fade = exp(-pow(length(o) / (uFocusR * 2.4), 2.0));
          vec3 gc = mix(vec3(0.28, 0.30, 0.32), vec3(0.20, 0.21, 0.23), tone);
          col = mix(col, gc, (minor * 0.12 + major * 0.22) * uGrid * fade);
        }
        float n = fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 97.0, vec2(12.9898, 78.233))) * 43758.5453);
        col += (n - 0.5) * 0.006;
        gl_FragColor = vec4(max(col, 0.0), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  m.frustumCulled = false; m.renderOrder = -1000;
  return m;
}

export class Stage {
  constructor(canvas, { variant = 'C', reduced = false, quality = null } = {}) {
    this.canvas = canvas; this.variantKey = VARIANTS[variant] ? variant : 'C'; this.variant = VARIANTS[this.variantKey];
    this.reduced = reduced;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.AgXToneMapping; this.renderer.toneMappingExposure = 1.15;
    // quality tier: software rasterisers and ?q=low get the light path (no glass transmission, DPR 1)
    const gl = this.renderer.getContext(); const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    this.gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown';
    const software = /swiftshader|llvmpipe|software/i.test(this.gpu);
    this.tier = quality === 'high' ? 'high' : quality === 'low' || software ? 'low' : 'high';
    this.maxDpr = this.tier === 'low' ? 1 : Math.min(window.devicePixelRatio || 1, 1.75); this.dpr = this.maxDpr;
    this.scene = new THREE.Scene();
    this.scene.environment = studioEnvironment(this.renderer);
    this.camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100); this.camera.position.set(0, 0, 14);
    this.key = new THREE.DirectionalLight('#ffffff', 1.4); this.key.position.set(4, 5, 6); this.scene.add(this.key);
    this.bg = backdrop(); this.scene.add(this.bg);
    this.root = new THREE.Group(); this.scene.add(this.root);
    this.orient = new THREE.Group(); this.root.add(this.orient);
    this.model = new THREE.Group(); this.orient.add(this.model);
    this.sparkLight = new THREE.PointLight(lin(PALETTE.vermilion), 0, 4, 2); this.model.add(this.sparkLight);
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: lin(PALETTE.vermilion), blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true, toneMapped: false }));
    this.glow.renderOrder = 10; this.scene.add(this.glow);
    this.parts = []; this.categories = new Map(); this.radius = 1.3;
    // state: target (from scroll) and current (damped)
    this.target = { explode: 0, open: 0.45, burst: 0, spark: 0.9, grid: 0, rx: 0, ry: 0, x: 0, y: 0, s: 1 };
    this.cur = { ...this.target };
    this.intro = reduced ? 1 : 0; this.userYaw = 0; this.yawVel = 0; this.userTilt = 0;
    this.pointer = new THREE.Vector2(); this.tilt = new THREE.Vector2();
    this.aperture = 0.6; this.tone = 0; this.toneCur = 0; this.hover = null; this.focusCat = null;
    this.raycaster = new THREE.Raycaster();
    this.frameTimes = []; this.lowPowerSteps = 0;
    this.timer = new THREE.Timer(); this.timer.connect?.(document);
    this._v = new THREE.Vector3(); this._q = new THREE.Quaternion();
  }

  async load(url) {
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.loadAsync(url);
    const brushed = brushedTexture();
    const make = {
      Titanium: () => new THREE.MeshPhysicalMaterial({ color: lin('#a7acb2'), metalness: 1, roughness: 0.34, roughnessMap: brushed, anisotropy: 0.8, anisotropyRotation: Math.PI / 2, envMapIntensity: 1.15 }),
      Graphite: () => new THREE.MeshPhysicalMaterial({ color: lin('#2b2d32'), metalness: 1, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.25 }),
      Ceramic: () => new THREE.MeshPhysicalMaterial({ color: lin(PALETTE.ivory), metalness: 0, roughness: 0.42, clearcoat: 0.85, clearcoatRoughness: 0.12 }),
      Glass: () => this.tier === 'high'
        ? new THREE.MeshPhysicalMaterial({ color: lin('#ffffff'), metalness: 0, roughness: 0.03, transmission: 1, thickness: 0.35, ior: 1.47, specularIntensity: 1, envMapIntensity: 1.25, attenuationColor: lin('#f6efe8'), attenuationDistance: 3 })
        : new THREE.MeshPhysicalMaterial({ color: lin('#ffffff'), metalness: 0, roughness: 0.04, transparent: true, opacity: 0.22, envMapIntensity: 1.6, depthWrite: false }),
      Vermilion: () => new THREE.MeshPhysicalMaterial({ color: lin(PALETTE.vermilion), metalness: 0.15, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 }),
      Spark: () => new THREE.MeshBasicMaterial({ color: lin(PALETTE.vermilion).multiplyScalar(1.6), toneMapped: false }),
    };
    const box = new THREE.Box3();
    gltf.scene.traverse((o) => {
      if (!o.isMesh || !o.userData || !o.userData.explode) return;
      const name = o.userData.material || o.material?.name || 'Titanium';
      o.material = (make[name] || make.Titanium)();
      o.material.userData.baseEmissive = new THREE.Color(0, 0, 0);
      o.geometry.computeBoundingBox();
      const center = o.geometry.boundingBox.getCenter(new THREE.Vector3());
      const p = {
        obj: o, mat: name, rest: o.position.clone(), restQ: o.quaternion.clone(),
        explode: new THREE.Vector3().fromArray(o.userData.explode), fan: o.userData.fan || 0, iris: o.userData.iris || 0,
        radialFlag: !!o.userData.radial, spark: !!o.userData.spark, layer: o.userData.layer || 0, center,
      };
      this.parts.push(p);
    });
    this.model.add(gltf.scene);
    gltf.scene.updateMatrixWorld(true);
    box.setFromObject(gltf.scene); const sphere = box.getBoundingSphere(new THREE.Sphere());
    gltf.scene.position.sub(sphere.center); this.radius = sphere.radius;
    gltf.scene.updateMatrixWorld(true);
    for (const p of this.parts) {
      const wc = p.center.clone().applyMatrix4(p.obj.matrixWorld);
      const radial = new THREE.Vector3(wc.x, 0, wc.z); // model axis is +Y (glTF)
      p.radial = radial.lengthSq() > 1e-4 ? radial.normalize() : new THREE.Vector3(0, 0, 0);
      p.dist = wc.length();
      p.seed = Math.random();
      if (p.spark) this.sparkPart = p;
      const cat = CATEGORIES.find((c) => c.mat === p.mat);
      if (cat) { if (!this.categories.has(cat.id)) this.categories.set(cat.id, []); this.categories.get(cat.id).push(p); p.cat = cat.id; }
    }
    this.orient.rotation.set(...this.variant.base);
    this.ready = true;
  }

  // --- inputs ---------------------------------------------------------------
  setChapter(c, bp, rects, focusPx) {
    const i = Math.min(4, Math.floor(c)), f = c - i, j = Math.min(5, i + 1);
    const A = KEYS[i], B = KEYS[j];
    const pick = (k) => { const a = A[k] < 0 ? this.aperture : A[k], b = B[k] < 0 ? this.aperture : B[k]; return a + (b - a) * f; };
    for (const k of ['explode', 'open', 'burst', 'spark', 'grid']) this.target[k] = pick(k);
    const ra = this.variant.rot[i], rb = this.variant.rot[j];
    this.target.rx = ra[0] + (rb[0] - ra[0]) * f; this.target.ry = ra[1] + (rb[1] - ra[1]) * f;
    const comp = (bp === 'm' && this.dynComp) ? this.dynComp : COMPOSITIONS[bp]; const ca = comp[i], cb = comp[j];
    // travel windows: the object waits for the outgoing copy to leave before it crosses the frame
    const win = TRAVEL[i] || [0, 1]; const g = Math.min(1, Math.max(0, (f - win[0]) / (win[1] - win[0]))); const gx = g * g * (3 - 2 * g);
    this.target.x = ca.x + (cb.x - ca.x) * gx; this.target.y = ca.y + (cb.y - ca.y) * f; this.target.s = ca.s + (cb.s - ca.s) * f;
    this.rects = rects; this.chapter = c;
  }
  snap() { Object.assign(this.cur, this.target); this.toneCur = this.tone; }
  setPointer(nx, ny) { this.pointer.set(nx, ny); }
  nudgeYaw(v) { this.yawVel += v; }

  resize(w, h) {
    this.w = w; this.h = h;
    this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    const vh = 2 * this.camera.position.z * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    this.view = { h: vh, w: vh * this.camera.aspect };
    this.bg.material.uniforms.uRes.value.set(w * this.dpr, h * this.dpr); this.bg.material.uniforms.uDpr.value = this.dpr;
  }

  // --- choreography -----------------------------------------------------------
  apply(dt, t) {
    const c = this.cur, T = this.target, k = this.reduced ? 30 : 5.5;
    for (const key in T) c[key] = damp(c[key], T[key], key === 'rx' || key === 'ry' ? 3.6 : k, dt);
    // user rotation with inertia
    this.userYaw += this.yawVel * dt; this.yawVel *= Math.exp(-dt * 3.2);
    if (!this.dragging && !this.reduced) this.userYaw *= Math.exp(-dt * 0.35); // drift home
    this.tilt.x = damp(this.tilt.x, this.pointer.x, 3, dt); this.tilt.y = damp(this.tilt.y, this.pointer.y, 3, dt);
    const idle = this.reduced ? 0 : Math.sin(t * 0.35) * 0.06;
    this.root.rotation.set(c.rx + this.tilt.y * 0.18 + this.userTilt, c.ry + this.userYaw + this.tilt.x * 0.32 + idle, 0, 'YXZ');
    // placement in the frame
    const size = c.s * 0.34 * Math.min(this.view.w, this.view.h);
    this.root.scale.setScalar(size / this.radius);
    this.root.position.set(c.x * this.view.w, c.y * this.view.h, 0);
    // intro assembly (per layer stagger)
    const I = this.intro;
    for (const p of this.parts) {
      const local = this.reduced ? 1 : smooth(0, 1, (I - p.layer * 0.045 - p.seed * 0.05) / 0.62);
      const scatter = (1 - local);
      const e = c.explode + scatter * 2.6;
      const pos = this._v.copy(p.rest).addScaledVector(p.explode, e);
      const burst = c.burst * (0.55 + p.dist * 0.35);
      pos.addScaledVector(p.radial, burst + scatter * 0.9 * p.dist + (p.radialFlag ? c.explode * 0.18 : 0));
      p.obj.position.copy(pos);
      // fan leaves spread as open grows; iris blades rest open (authored pose) and close by their iris angle
      const ang = (p.fan ? p.fan * c.open : p.iris ? p.iris * 1.3 * (1 - Math.min(1, c.open)) : 0) + c.burst * (p.iris ? 0.9 : p.fan ? 0.4 : 0) + scatter * (p.seed - 0.5) * 2;
      if (ang) { this._q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, ang); p.obj.quaternion.copy(p.restQ).multiply(this._q); }
      else if (scatter > 0) { p.obj.quaternion.copy(p.restQ); p.obj.rotateX(scatter * (p.seed - 0.5) * 1.4); }
      else p.obj.quaternion.copy(p.restQ);
      // highlight
      const hi = (this.hover && this.hover === p.cat) || (this.focusCat && this.focusCat === p.cat);
      if (p.obj.material.emissive) {
        const tgt = hi ? 0.22 : 0; p.hl = damp(p.hl || 0, tgt, 10, dt);
        p.obj.material.emissive.copy(lin(PALETTE.vermilion)).multiplyScalar(p.hl);
      }
    }
    // spark
    this.model.updateMatrixWorld(true);
    const ignite = this.reduced ? 1 : smooth(0.02, 0.22, I);
    const flash = this.reduced ? 0 : Math.exp(-Math.pow((I - 0.16) / 0.06, 2)) * 2.2;
    const pulse = 1 + Math.sin(t * 2.1) * 0.06;
    const sp = (c.spark * ignite + flash) * pulse;
    if (this.sparkPart) {
      const wp = this.sparkPart.center.clone().applyMatrix4(this.sparkPart.obj.matrixWorld);
      this.glow.position.copy(wp);
      this.sparkLight.position.copy(this.model.worldToLocal(wp.clone()));
      this.sparkLight.intensity = sp * 2.2 * (this.root.scale.x ** 2);
      this.sparkLight.distance = 3 * this.root.scale.x;
      const g = this.root.scale.x * this.radius * 0.9 * Math.min(1.6, 0.35 + sp * 0.55);
      this.glow.scale.setScalar(g);
      const lightTone = this.toneCur > 0.5;
      this.glow.material.blending = lightTone ? THREE.NormalBlending : THREE.AdditiveBlending;
      this.glow.material.opacity = Math.min(1, sp * (lightTone ? 0.32 : 0.55));
    }
    // backdrop uniforms
    const u = this.bg.material.uniforms; u.uTime.value = t; u.uGrid.value = c.grid;
    if (this.rects) { u.uCount.value = Math.min(8, this.rects.length); this.rects.slice(0, 8).forEach((r, i) => u.uRects.value[i].set(r[0], r[1], r[2], 0)); }
    const sc = this.project(this.root.position);
    u.uFocus.value.set(sc.x, sc.y); u.uFocusR.value = Math.max(260, size / this.view.h * this.h * 1.25);
    this.tone = this.toneAtY(sc.y); this.toneCur = damp(this.toneCur, this.tone, 6, dt);
    this.scene.environmentIntensity = 1 + this.toneCur * 0.15;
    this.key.intensity = 1.4 - this.toneCur * 0.3;
  }

  toneAtY(y) { if (!this.rects) return 0; let t = 0; for (const r of this.rects) if (y >= r[0] && y < r[1]) t = r[2]; return t; }

  project(v) { const p = v.clone().project(this.camera); return { x: (p.x * 0.5 + 0.5) * this.w, y: (-p.y * 0.5 + 0.5) * this.h, z: p.z }; }

  // world-space anchor for a category: the outermost visible part of it
  anchor(catId) {
    const list = this.categories.get(catId); if (!list) return null;
    let best = null, bestScore = -Infinity;
    for (const p of list) {
      const wc = p.center.clone().applyMatrix4(p.obj.matrixWorld);
      const s = this.project(wc); const score = -s.z * 0.001 - s.x * 0.002 + (p.spark ? 1 : 0); // prefer near + left
      if (score > bestScore) { bestScore = score; best = { world: wc, screen: s }; }
    }
    return best;
  }
  screenRadius() {
    const c = this.root.position.clone(); const r = this.radius * this.root.scale.x;
    const a = this.project(c), b = this.project(c.clone().add(new THREE.Vector3(r, 0, 0)));
    return { cx: a.x, cy: a.y, r: Math.abs(b.x - a.x) };
  }

  pick(clientX, clientY) {
    if (!this.ready) return null;
    const ndc = new THREE.Vector2((clientX / this.w) * 2 - 1, -(clientY / this.h) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = this.raycaster.intersectObjects(this.parts.map((p) => p.obj), false)[0];
    if (!hit) return null; return this.parts.find((p) => p.obj === hit.object)?.cat || null;
  }

  render() {
    const t0 = performance.now();
    this.timer.update(); const dt = Math.min(this.timer.getDelta(), 0.05), t = this.timer.getElapsed();
    if (this.ready) this.apply(dt, t);
    this.renderer.render(this.scene, this.camera);
    this.governor(performance.now() - t0, dt);
  }
  // simple quality governor: if frames stay slow, step DPR down (never below 1)
  governor(cpuMs, dt) {
    this.frameTimes.push(dt * 1000); if (this.frameTimes.length < 90) return;
    const sorted = [...this.frameTimes].sort((a, b) => a - b); const p50 = sorted[45]; this.frameTimes.length = 0;
    if (p50 > 34 && this.dpr > 1) { this.dpr = Math.max(1, this.dpr - 0.25); this.lowPowerSteps++; this.resize(this.w, this.h); }
  }
}
