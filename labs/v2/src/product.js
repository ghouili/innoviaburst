import { t } from './i18n.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// The Living Blueprint (reference 10): a digital product built as an architectural model.
// Stacked stone and graphite slabs, a perforated ceramic block on an engineering grid, a glass
// cage with shelves, three glass panels (Digital Product, data flow sheaf, AI Workflow), a
// titanium pipe frame with lit joints and vermilion pipes along the base.
//   update(p)        assembles it from scroll (0..1)
//   setExplode(e)    lifts the layers apart (0 assembled .. 1 exploded)
//   setFocus(id)     brings one part forward: 'interface' | 'dataflow' | 'workflow'
//   pick(raycaster)  returns the part id under the pointer

const V = (THREE, a) => new THREE.Vector3(...a);

function panelCanvas(kind, theme, ph = 0, c = null) {
  const W = 640, H = 430; if (!c) { c = document.createElement('canvas'); c.width = W; c.height = H; } const g = c.getContext('2d'); g.clearRect(0, 0, W, H);
  const dark = theme === 'dark';
  const ink = dark ? '#f3f1eb' : '#101114', mute = dark ? 'rgba(243,241,235,0.55)' : 'rgba(16,17,20,0.55)', line = dark ? 'rgba(243,241,235,0.16)' : 'rgba(16,17,20,0.14)';
  g.fillStyle = dark ? 'rgba(18,19,23,0.78)' : 'rgba(252,251,248,0.72)'; g.fillRect(0, 0, W, H);
  g.strokeStyle = dark ? 'rgba(243,241,235,0.35)' : 'rgba(16,17,20,0.3)'; g.lineWidth = 3; g.strokeRect(2, 2, W - 4, H - 4);
  g.fillStyle = ink; g.font = '600 30px "Space Grotesk", sans-serif';
  if (kind === 'product') {
    g.fillText(t('Digital Product'), 36, 62);
    // sidebar dots + bars
    for (let i = 0; i < 5; i++) { g.fillStyle = i === 1 ? '#ff5c35' : mute; g.beginPath(); g.arc(48, 120 + i * 46, 8, 0, 7); g.fill(); g.fillStyle = line; g.fillRect(66, 114 + i * 46, 80, 12); }
    g.fillStyle = line; g.fillRect(190, 100, 260, 14); g.fillRect(190, 126, 180, 10);
    g.strokeStyle = line; g.lineWidth = 1; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(190, 170 + i * 46); g.lineTo(W - 36, 170 + i * 46); g.stroke(); }
    // live chart: each point breathes, the line keeps climbing
    const pts = [[190, 370], [240, 340], [280, 352], [330, 300], [372, 318], [420, 250], [470, 268], [520, 200], [W - 36, 176]].map(([x, y], i) => [x, y + Math.sin(ph * 1.3 + i * 0.9) * 14 * (i > 0 ? 1 : 0)]);
    const grad = g.createLinearGradient(0, 170, 0, 380); grad.addColorStop(0, 'rgba(255,92,53,0.7)'); grad.addColorStop(1, 'rgba(255,92,53,0)');
    g.beginPath(); g.moveTo(190, 390); pts.forEach(([x, y]) => g.lineTo(x, y)); g.lineTo(W - 36, 390); g.closePath(); g.fillStyle = grad; g.fill();
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.strokeStyle = '#ff5c35'; g.lineWidth = 4; g.stroke();
  } else {
    g.fillText(t('AI Workflow'), 36, 62);
    const node = (x, y, on) => { g.lineWidth = 3; g.strokeStyle = on ? '#ff5c35' : mute; g.fillStyle = on ? '#ff5c35' : 'transparent'; g.beginPath(); g.roundRect(x, y, 96, 52, 10); if (on) g.fill(); g.stroke(); };
    // live run: request -> AI -> review, one step lit at a time
    const step = Math.floor(ph * 1.4) % 4; // 0 inputs, 1 wires in, 2 AI, 3 outputs
    node(60, 140, step === 0); node(60, 280, step === 0); node(272, 210, true); node(484, 140, step === 3); node(484, 280, step === 3);
    const wire = (on, f) => { g.strokeStyle = on ? '#ff5c35' : mute; g.lineWidth = on ? 4 : 3; g.beginPath(); f(); g.stroke(); };
    wire(step === 1, () => { g.moveTo(156, 166); g.bezierCurveTo(220, 166, 220, 236, 272, 236); g.moveTo(156, 306); g.bezierCurveTo(220, 306, 220, 236, 272, 236); });
    wire(step === 3, () => { g.moveTo(368, 236); g.bezierCurveTo(430, 236, 430, 166, 484, 166); g.moveTo(368, 236); g.bezierCurveTo(430, 236, 430, 306, 484, 306); });
    if (step === 2) { g.strokeStyle = 'rgba(255,92,53,0.45)'; g.lineWidth = 2; g.strokeRect(262, 200, 116, 72); }
    g.fillStyle = dark ? '#101114' : '#fff'; g.beginPath(); g.moveTo(310, 222); g.lineTo(310, 250); g.lineTo(334, 236); g.closePath(); g.fill();
  }
  return c;
}
function slabCanvas(kind) {
  // stone with faint veins, or perforated ceramic
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  if (kind === 'stone') {
    g.fillStyle = '#e6e1d6'; g.fillRect(0, 0, N, N);
    for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(120,112,100,${0.05 + Math.random() * 0.08})`; g.lineWidth = 0.6 + Math.random() * 1.6; g.beginPath(); let x = Math.random() * N, y = Math.random() * N; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (Math.random() - 0.3) * 120; y += (Math.random() - 0.5) * 60; g.lineTo(x, y); } g.stroke(); }
  } else {
    g.fillStyle = '#ece8df'; g.fillRect(0, 0, N, N);
    const s = 32; for (let y = s / 2; y < N; y += s) for (let x = s / 2; x < N; x += s) { const r = g.createRadialGradient(x - 2, y - 2, 1, x, y, 9); r.addColorStop(0, '#3a3a3c'); r.addColorStop(0.7, '#6b6862'); r.addColorStop(1, '#ece8df'); g.fillStyle = r; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }
  }
  return c;
}
function dashCanvas() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 4; const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 256, 0); grad.addColorStop(0, 'rgba(255,92,53,0.35)'); grad.addColorStop(0.72, 'rgba(255,92,53,0.35)'); grad.addColorStop(0.86, 'rgba(255,170,130,1)'); grad.addColorStop(1, 'rgba(255,92,53,0.35)');
  g.fillStyle = grad; g.fillRect(0, 0, 256, 4); return c;
}

export function buildProduct(THREE, { mats, theme }) {
  const group = new THREE.Group(); let curTheme = theme;
  const parts = []; // { obj, rest, delay, rise, layer, part }
  const tex = (canvas) => { const tx = new THREE.CanvasTexture(canvas); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; return tx; };
  const add = (obj, { delay = 0, rise = 0.6, layer = 0, part = null } = {}) => { group.add(obj); parts.push({ obj, rest: null, delay, rise, layer, part, s: 1 }); return obj; };
  const edgeMat = new THREE.LineBasicMaterial({ color: theme === 'dark' ? 0xd6d3cb : 0x2a2c31, transparent: true, opacity: 0.55 });
  const withEdges = (mesh, opacity) => { const l = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), opacity ? edgeMat.clone() : edgeMat); if (opacity) l.material.opacity = opacity; mesh.add(l); return mesh; };

  // ---------------------------------------------------------------- base: stone, graphite, grid, perforated block
  const stoneT = tex(slabCanvas('stone'));
  const stone = new THREE.MeshPhysicalMaterial({ map: stoneT, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  const graphite = new THREE.MeshPhysicalMaterial({ color: 0x2b2d32, metalness: 0.6, roughness: 0.38 });
  const s1 = add(withEdges(new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.24, 3.3), stone), 0.25), { delay: 0, rise: 0.4, layer: 0 }); s1.position.set(0, -1.5, 0);
  const s2 = add(new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.13, 2.8), graphite), { delay: 0.05, rise: 0.4, layer: 1 }); s2.position.set(0.05, -1.31, -0.02);
  const grid = new THREE.GridHelper(3.8, 24, 0xff5c35, theme === 'dark' ? 0x6b6e74 : 0x9a9690); grid.material.transparent = true; grid.material.opacity = 0.5; grid.scale.z = 2.5 / 3.8;
  add(grid, { delay: 0.08, rise: 0.3, layer: 1 }); grid.position.set(0.05, -1.24, 0);
  const perfT = tex(slabCanvas('perf')); perfT.wrapS = perfT.wrapT = THREE.RepeatWrapping; perfT.repeat.set(1.6, 1.1);
  const perfMats = [stone, stone, new THREE.MeshPhysicalMaterial({ map: perfT, roughness: 0.5, clearcoat: 0.3 }), stone, stone, stone];
  const block = add(withEdges(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.2, 1.3), perfMats), 0.3), { delay: 0.12, rise: 0.5, layer: 2, part: 'dataflow' }); block.position.set(-0.35, -1.12, 0.45);

  // ---------------------------------------------------------------- glass cage: shelves + two walls (fake glass, no transmission: cheap and stable)
  const glass = new THREE.MeshPhysicalMaterial({ color: theme === 'dark' ? 0x9fb3bf : 0xcfe0e8, transparent: true, opacity: 0.14, roughness: 0.06, metalness: 0, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
  [[-0.35, 3.6, 2.4, 3], [0.55, 3.2, 2.2, 4], [1.35, 2.6, 1.9, 5]].forEach(([y, w, d, layer], i) => { const m = add(withEdges(new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), glass)), { delay: 0.18 + i * 0.07, rise: 0.8, layer }); m.position.set(0.2, y, -0.05); });
  const wallB = add(withEdges(new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.7), glass), 0.35), { delay: 0.22, rise: 1.0, layer: 3 }); wallB.position.set(0.2, 0.1, -1.15);
  const wallR = add(withEdges(new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.7), glass), 0.35), { delay: 0.25, rise: 1.0, layer: 3 }); wallR.position.set(1.9, 0.1, 0); wallR.rotation.y = Math.PI / 2;

  // ---------------------------------------------------------------- titanium pipe frame with lit joints
  const ti = mats.SplitBand, lightMat = new THREE.MeshBasicMaterial({ color: 0xff7a52, toneMapped: false });
  const pipe = (pts, r, mat, opts) => { const cv = new THREE.CatmullRomCurve3(pts.map((p) => V(THREE, p)), false, 'catmullrom', 0.02); const m = add(new THREE.Mesh(new THREE.TubeGeometry(cv, 64, r, 10, false), mat), opts); m.userData.curve = cv; return m; };
  pipe([[-1.55, -1.2, -1.05], [-1.55, 1.85, -1.05], [-1.5, 2.0, -1.05], [1.3, 2.0, -1.05], [1.35, 1.95, -1.05], [1.35, 1.65, -1.05]], 0.045, ti, { delay: 0.3, rise: 1.2, layer: 5 });
  pipe([[-1.55, 2.0, -1.0], [-1.55, 2.0, 0.6], [-1.5, 1.95, 0.65], [-1.5, 1.7, 0.65]], 0.04, ti, { delay: 0.34, rise: 1.2, layer: 5 });
  [[-1.55, 2.0, -1.05], [1.33, 2.0, -1.05], [-1.55, 2.0, 0.62], [-1.55, 0.55, -1.05]].forEach((p, i) => { const m = add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), lightMat), { delay: 0.4 + i * 0.03, rise: 1.2, layer: 5 }); m.position.copy(V(THREE, p)); });

  // ---------------------------------------------------------------- panels
  const canv = { product: panelCanvas('product', theme), workflow: panelCanvas('workflow', theme) }, ptex = { product: tex(canv.product), workflow: tex(canv.workflow) };
  const panelMat = (kind) => new THREE.MeshBasicMaterial({ map: ptex[kind], transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  const redraw = (ph) => { for (const k of ['product', 'workflow']) { panelCanvas(k, curTheme, ph, canv[k]); ptex[k].needsUpdate = true; } };
  const frameMat = new THREE.LineBasicMaterial({ color: 0xff5c35, transparent: true, opacity: 0.85 });
  const mkPanel = (kind, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), panelMat(kind)); m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), frameMat)); return m; };
  const pProduct = add(mkPanel('product', 2.0, 1.35), { delay: 0.42, rise: 1.0, layer: 4, part: 'interface' }); pProduct.position.set(-0.75, 0.45, 0.25); pProduct.rotation.y = 0.32;
  const pWorkflow = add(mkPanel('workflow', 1.6, 1.08), { delay: 0.5, rise: 1.0, layer: 5, part: 'workflow' }); pWorkflow.position.set(1.25, 1.05, -0.2); pWorkflow.rotation.y = -0.5;
  // middle glass panel carrying the data flow sheaf
  const pFlow = add(withEdges(new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.3), glass), 0.6), { delay: 0.46, rise: 1.0, layer: 4, part: 'dataflow' }); pFlow.position.set(0.35, 0.25, -0.45);

  // ---------------------------------------------------------------- vermilion data flow: a sheaf of curves through the middle panel + pipes on the base
  const dashT = tex(dashCanvas()); dashT.wrapS = THREE.RepeatWrapping; dashT.repeat.set(2, 1);
  const flowMat = new THREE.MeshBasicMaterial({ map: dashT, transparent: true, toneMapped: false, depthWrite: false, opacity: 0.95 });
  const sheaf = new THREE.Group(); sheaf.position.copy(pFlow.position);
  const sheafCurves = [], sheafGeos = [];
  for (let i = 0; i < 16; i++) {
    const k = i / 15, sx = -0.5 + k * 1.0, w = Math.sin(k * Math.PI);
    const pts = [[-0.9 + k * 0.3, -1.45, 0.35], [sx * 0.6, -0.8, 0.15], [sx + 0.25 * w, 0.0, 0.0], [sx * 0.8 - 0.2, 0.7, -0.02], [0.2 + sx * 0.5, 1.15, 0.05]];
    const cv = new THREE.CatmullRomCurve3(pts.map((p) => V(THREE, p))); sheafCurves.push(cv);
    sheafGeos.push(new THREE.TubeGeometry(cv, 48, 0.007 + 0.004 * w, 5, false));
  }
  sheaf.add(new THREE.Mesh(mergeGeometries(sheafGeos), flowMat)); sheafGeos.forEach((g) => g.dispose()); // 16 tubes, one draw call
  add(sheaf, { delay: 0.55, rise: 0.0, layer: 4, part: 'dataflow' });
  const pipeMat = new THREE.MeshPhysicalMaterial({ color: 0xff5c35, roughness: 0.35, metalness: 0.2, emissive: 0xff5c35, emissiveIntensity: 0.35 });
  const flowPipes = [
    pipe([[-2.3, -1.24, 1.45], [-1.2, -1.24, 1.45], [-1.15, -1.24, 1.4], [-1.15, -1.24, 0.95], [-1.1, -1.02, 0.9]], 0.032, pipeMat, { delay: 0.2, rise: 0.3, layer: 1, part: 'dataflow' }),
    pipe([[2.2, -1.24, 1.2], [1.0, -1.24, 1.2], [0.95, -1.24, 1.15], [0.95, -0.6, 0.6], [1.1, 0.5, -0.1]], 0.028, pipeMat, { delay: 0.28, rise: 0.3, layer: 1, part: 'workflow' }),
    pipe([[-1.5, -1.24, -0.8], [-1.5, -0.4, -0.8], [-1.0, -0.1, -0.2], [-0.95, 0.0, 0.1]], 0.028, pipeMat, { delay: 0.32, rise: 0.3, layer: 2, part: 'interface' }),
  ];

  // ---------------------------------------------------------------- live data: glowing packets travelling along every flow
  const packetMat = new THREE.MeshBasicMaterial({ color: 0xffb08c, toneMapped: false, transparent: true });
  const packetGeo = new THREE.SphereGeometry(1, 10, 8);
  const streams = []; // { mesh, curves: [{cv, off, k}], scale }
  const mkStream = (parent, curves, perCurve, scale) => {
    const list = []; curves.forEach((cv, ci) => { for (let j = 0; j < perCurve; j++) list.push({ cv, off: (j / perCurve + ci * 0.137) % 1, k: 0.8 + ((ci * 7 + j * 3) % 5) * 0.1 }); });
    const mesh = new THREE.InstancedMesh(packetGeo, packetMat, list.length); mesh.frustumCulled = false; parent.add(mesh); streams.push({ mesh, list, scale }); };
  mkStream(sheaf, sheafCurves, 2, 0.022);
  flowPipes.forEach((m) => mkStream(m, [m.userData.curve], 5, 0.04));
  const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();

  // ---------------------------------------------------------------- blueprint build-up: orange outlines first, then the solid rises into them
  const ghostSrc = parts.filter((q) => q.obj.isMesh && /Box|Plane/.test(q.obj.geometry.type));
  const ghosts = [];
  const scanMat = new THREE.MeshBasicMaterial({ color: 0xff5c35, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const scan = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 3.7), scanMat); scan.rotation.x = -Math.PI / 2; group.add(scan);
  const scanEdge = new THREE.LineSegments(new THREE.EdgesGeometry(scan.geometry), new THREE.LineBasicMaterial({ color: 0xff7a52, transparent: true, opacity: 0, toneMapped: false })); scan.add(scanEdge);

  // ---------------------------------------------------------------- a warm light that follows the pointer across the glass
  const cursor = new THREE.PointLight(0xff8a60, 0, 4.5, 2); cursor.position.set(0, 1, 2); group.add(cursor);

  // ---------------------------------------------------------------- annotations follow the parts they name
  const anchor = (parent, local) => { const o = new THREE.Object3D(); o.position.copy(V(THREE, local)); parent.add(o); return o; };
  const anchorsLocal = [
    { id: 'interface', code: 'P.01', t: 'Interface', obj: anchor(pProduct, [-0.95, 0.62, 0]) },
    { id: 'dataflow', code: 'P.02', t: 'Data flow', obj: anchor(block, [-0.9, 0.1, 0.4]) },
    { id: 'workflow', code: 'P.03', t: 'AI workflow', obj: anchor(pWorkflow, [0.75, 0.5, 0]) },
    { id: 'product', code: '', t: 'Digital product (exploded)', obj: anchor(s1, [2.3, 0.1, 1.2]) },
  ];

  // picking proxies: one per part
  const pickables = parts.filter((p) => p.part && (p.obj.isMesh || p.obj.isGroup)).map((p) => p.obj);

  const pointer = { x: 0, y: 0 }; let lastDraw = -1;
  let prog = 0, explode = 0, expT = 0, focus = null; const fcur = { interface: 0, dataflow: 0, workflow: 0 };
  const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  return {
    group, pickables,
    setTheme(th) {
      if (th === curTheme) return; curTheme = th;
      edgeMat.color.set(th === 'dark' ? 0xd6d3cb : 0x2a2c31); glass.color.set(th === 'dark' ? 0x9fb3bf : 0xcfe0e8);
      redraw(lastDraw > 0 ? lastDraw : 0);
    },
    setExplode(e) { expT = Math.max(0, Math.min(1, e)); },
    setFocus(id) { focus = id; },
    setPointer(x, y) { pointer.x = x; pointer.y = y; },
    focusInfo() { const id = focus || Object.keys(fcur).reduce((a, b) => (fcur[a] > fcur[b] ? a : b)); return { id, amt: fcur[id] || 0 }; },
    get focus() { return focus; },
    pick(raycaster) {
      const hit = raycaster.intersectObjects(pickables, true)[0]; if (!hit) return null;
      let o = hit.object; while (o && !parts.find((p) => p.obj === o && p.part)) o = o.parent;
      const p = parts.find((q) => q.obj === o); return p ? p.part : null;
    },
    update(p, time, dt = 0.016, reduced = false) {
      prog = p; group.visible = p > 0.01;
      explode += (expT - explode) * (reduced ? 1 : 1 - Math.exp(-dt * 8));
      for (const k in fcur) fcur[k] += ((focus === k ? 1 : 0) - fcur[k]) * (reduced ? 1 : 1 - Math.exp(-dt * 6));
      const speed = 0.35 + fcur.dataflow * 0.9;
      dashT.offset.x -= dt * speed * (reduced ? 0 : 1);
      for (const q of parts) {
        if (!q.rest) { q.rest = q.obj.position.clone(); q.s = q.obj.scale.x; } // positions are set after add(), so capture on first frame
        const e = smooth(q.delay * 0.7, q.delay * 0.7 + 0.45, p);
        q.obj.position.copy(q.rest);
        q.obj.position.y += -(1 - e) * q.rise + explode * (q.layer * 0.3 - 0.75); // lift layers apart, keep the whole centred
        const f = q.part ? fcur[q.part] : 0, dim = focus && q.part && focus !== q.part ? 1 : 0;
        if (f > 0.001) { q.obj.position.z += f * 0.45; q.obj.position.y += f * 0.12; }
        q.obj.scale.setScalar(Math.max(0.001, q.s * e * (1 + f * 0.08)));
        if (q.obj.material && 'opacity' in q.obj.material && q.obj.material.transparent && q.obj.userData.baseO === undefined) q.obj.userData.baseO = q.obj.material.opacity;
        if (q.obj === pProduct || q.obj === pWorkflow) q.obj.material.opacity = q.obj.userData.baseO * (1 - dim * 0.55);
      }
      // blueprint ghosts are created once rest positions are known
      if (!ghosts.length && ghostSrc.length) for (const q of ghostSrc) {
        const gm = new THREE.LineBasicMaterial({ color: 0xff5c35, transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
        const gl = new THREE.LineSegments(new THREE.EdgesGeometry(q.obj.geometry), gm); gl.rotation.copy(q.obj.rotation); gl.visible = false; group.add(gl); ghosts.push({ gl, q });
      }
      for (const { gl, q } of ghosts) {
        const d = q.delay * 0.7, e = smooth(d, d + 0.45, p), o = smooth(d - 0.3, d - 0.05, p) * (1 - e);
        gl.visible = o > 0.01; if (!gl.visible) continue;
        gl.material.opacity = o * 0.9; gl.position.copy(q.rest); gl.position.y += explode * (q.layer * 0.3 - 0.75);
      }
      const sp = smooth(0, 0.85, p); scan.visible = p > 0.02 && p < 0.97;
      if (scan.visible) { scan.position.set(0.1, -1.6 + 3.9 * sp, 0); const b = Math.sin(Math.PI * Math.min(1, p / 0.95)); scanMat.opacity = 0.07 * b; scanEdge.material.opacity = 0.75 * b; }
      // packets
      const live = p > 0.85;
      for (const st of streams) {
        st.mesh.visible = live; if (!live) continue;
        const v = (reduced ? 0 : time) * (0.12 + 0.3 * fcur.dataflow);
        st.list.forEach((it, i) => { const u = (it.off + v * it.k) % 1; it.cv.getPointAt(u, _p); const sc = st.scale * (0.7 + 0.3 * Math.sin(u * Math.PI)); _m.compose(_p, _q, _s.setScalar(sc)); st.mesh.setMatrixAt(i, _m); });
        st.mesh.instanceMatrix.needsUpdate = true;
      }
      packetMat.opacity = 0.75 + 0.25 * fcur.dataflow;
      // live panels, redrawn about 8 times a second while the product is on screen
      if (live && !reduced && time - lastDraw > 0.12) { lastDraw = time; redraw(time); }
      // pointer light
      cursor.intensity = live ? 0.55 + 0.9 * Math.max(fcur.interface, fcur.dataflow, fcur.workflow) : 0;
      cursor.position.set(pointer.x * 4.2, 0.9 - pointer.y * 2.6, 1.9);
      lightMat.color.setHSL(0.04, 1, 0.6 + 0.08 * Math.sin(time * 3) * (reduced ? 0 : 1));
      pipeMat.emissiveIntensity = 0.3 + 0.5 * fcur.dataflow + 0.1 * Math.sin(time * 2.4) * (reduced ? 0 : 1);
    },
    explodeAmount: () => explode,
    moving: () => Math.abs(explode - expT) > 0.002 || Object.keys(fcur).some((k) => Math.abs(fcur[k] - (focus === k ? 1 : 0)) > 0.004),
    setLowPower() { cursor.visible = false; for (const m of [stone, graphite, glass, pipeMat, ...perfMats]) { if (m.clearcoat) { m.clearcoat = 0; m.needsUpdate = true; } } },
    anchors() {
      if (prog < 0.6) return [];
      group.updateMatrixWorld(true);
      return anchorsLocal.filter((a) => a.id !== 'product' || explode > 0.35).map((a) => ({ id: a.id, code: a.code, t: a.t, world: a.obj.getWorldPosition(new THREE.Vector3()) }));
    },
  };
}
