import { t } from './i18n.js';
// The Living Blueprint product structure (approved board 02): ceramic base with an
// engineering grid, glass floors, titanium frame, UI panels and vermilion data flow.
// Assembles from progress p (0..1) with a staggered rise.

function uiCanvas(kind, theme) {
  const W = 512, H = 340, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const dark = theme === 'dark';
  const bg = dark ? 'rgba(22,23,27,0.92)' : 'rgba(250,249,246,0.94)', ink = dark ? '#f3f1eb' : '#101114', mute = dark ? '#92979d' : '#5d6268', line = dark ? '#2f3137' : '#d9d6cd';
  g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = line; g.lineWidth = 2; g.strokeRect(1, 1, W - 2, H - 2);
  g.fillStyle = ink; g.font = '600 26px "Space Grotesk", sans-serif'; g.fillText(t(kind === 'product' ? 'Digital Product' : 'AI Workflow'), 28, 50);
  g.fillStyle = mute; g.font = '500 15px "IBM Plex Mono", monospace'; g.fillText(kind === 'product' ? 'A.01 / INTERFACE' : 'A.03 / AI WORKFLOW', 28, 78);
  if (kind === 'product') {
    for (let i = 0; i < 4; i++) { g.fillStyle = line; g.fillRect(28, 110 + i * 36, 110, 14); }
    g.strokeStyle = line; g.lineWidth = 1; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(170, 120 + i * 40); g.lineTo(W - 28, 120 + i * 40); g.stroke(); }
    const grad = g.createLinearGradient(0, 130, 0, 300); grad.addColorStop(0, 'rgba(255,92,53,0.55)'); grad.addColorStop(1, 'rgba(255,92,53,0)');
    const pts = [[170, 280], [220, 250], [260, 262], [300, 210], [345, 222], [390, 170], [430, 182], [W - 28, 130]];
    g.beginPath(); g.moveTo(170, 300); pts.forEach(([x, y]) => g.lineTo(x, y)); g.lineTo(W - 28, 300); g.closePath(); g.fillStyle = grad; g.fill();
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.strokeStyle = '#ff5c35'; g.lineWidth = 4; g.stroke();
  } else {
    const box = (x, y, w, h, fill) => { g.fillStyle = fill ? '#ff5c35' : 'transparent'; g.strokeStyle = fill ? '#ff5c35' : mute; g.lineWidth = 2; if (fill) g.fillRect(x, y, w, h); g.strokeRect(x, y, w, h); };
    box(28, 150, 110, 70, false); box(200, 140, 112, 90, true); box(374, 150, 110, 70, false);
    g.strokeStyle = '#ff5c35'; g.lineWidth = 3; g.beginPath(); g.moveTo(138, 185); g.lineTo(200, 185); g.moveTo(312, 185); g.lineTo(374, 185); g.stroke();
    g.fillStyle = mute; g.font = '500 14px "IBM Plex Mono", monospace'; g.fillText('REQUEST', 44, 250); g.fillText('REVIEW', 392, 250);
    g.fillStyle = '#101114'; g.font = '600 15px "IBM Plex Mono", monospace'; g.fillText('AI', 244, 190);
  }
  return c;
}
function gridCanvas(theme) {
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); const dark = theme === 'dark';
  g.fillStyle = dark ? '#d9d6cd' : '#efece5'; g.fillRect(0, 0, N, N);
  g.strokeStyle = dark ? 'rgba(16,17,20,0.22)' : 'rgba(16,17,20,0.18)'; g.lineWidth = 1;
  for (let i = 0; i <= N; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, N); g.moveTo(0, i); g.lineTo(N, i); g.stroke(); }
  g.strokeStyle = 'rgba(16,17,20,0.4)'; g.lineWidth = 2; for (let i = 0; i <= N; i += 128) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, N); g.moveTo(0, i); g.lineTo(N, i); g.stroke(); }
  return c;
}
function dashCanvas() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 4; const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 256, 0); grad.addColorStop(0, 'rgba(255,92,53,0.25)'); grad.addColorStop(0.7, 'rgba(255,92,53,0.25)'); grad.addColorStop(0.85, 'rgba(255,140,100,1)'); grad.addColorStop(1, 'rgba(255,92,53,0.25)');
  g.fillStyle = grad; g.fillRect(0, 0, 256, 4); return c;
}

export function buildProduct(THREE, { mats, theme }) {
  const group = new THREE.Group(); const items = []; let curTheme = theme;
  const add = (mesh, delay, rise = 0.6) => { mesh.userData.rest = mesh.position.clone(); mesh.userData.delay = delay; mesh.userData.rise = rise; group.add(mesh); items.push(mesh); return mesh; };
  const tex = (canvas) => { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  // base slab with engineering grid
  const gridT = tex(gridCanvas(theme)); gridT.wrapS = gridT.wrapT = THREE.RepeatWrapping; gridT.repeat.set(2, 1.4);
  const baseMats = [new THREE.MeshPhysicalMaterial({ color: 0xe9e6dd, roughness: 0.5, clearcoat: 0.4 })];
  const base = add(new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.08, 2.9), [baseMats[0], baseMats[0], new THREE.MeshPhysicalMaterial({ map: gridT, roughness: 0.55, clearcoat: 0.3 }), baseMats[0], baseMats[0], baseMats[0]]), 0, 0.3);
  base.position.set(0, -1.2, 0); base.userData.rest = base.position.clone();
  // perforated sub-floor
  const perfT = mats.PerforatedBand.map.clone(); perfT.wrapS = perfT.wrapT = THREE.RepeatWrapping; perfT.repeat.set(1.2, 3);
  const perf = add(new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.1), new THREE.MeshPhysicalMaterial({ color: 0xb4b9bf, metalness: 1, roughness: 0.3, map: perfT, alphaTest: 0.5, side: THREE.DoubleSide })), 0.08);
  perf.rotation.x = -Math.PI / 2; perf.position.set(-0.95, -0.95, 0.45); perf.userData.rest = perf.position.clone();
  // glass floors
  const glassMat = mats.Glass;
  [[-0.25, 3.6, 2.4], [0.75, 3.0, 2.0]].forEach(([y, w, d], i) => { const m = add(new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), glassMat), 0.18 + i * 0.1); m.position.set(0.1, y, 0); m.userData.rest = m.position.clone(); });
  // blueprint edge lines (theme-aware)
  const edgeMat = new THREE.LineBasicMaterial({ color: theme === 'dark' ? 0xf3f1eb : 0x101114, transparent: true, opacity: 0.55 });
  const edges = (mesh, delay) => { const l = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), edgeMat); l.position.copy(mesh.userData.rest); l.rotation.copy(mesh.rotation); add(l, delay, mesh.userData.rise); };
  items.filter((m) => m.geometry && m.geometry.type === 'BoxGeometry').forEach((m) => edges(m, m.userData.delay + 0.02));
  // titanium frame
  const ti = mats.SplitBand; const postG = new THREE.BoxGeometry(0.06, 2.6, 0.06);
  [[-1.6, -1.1], [1.75, -1.1], [-1.6, 1.1], [1.75, 1.1]].forEach(([x, z], i) => { const m = add(new THREE.Mesh(postG, ti), 0.12 + i * 0.03, 1.0); m.position.set(x, 0.12, z); m.userData.rest = m.position.clone(); });
  [[0.07, 1.42, -1.1, 3.4], [0.07, 1.42, 1.1, 3.4]].forEach(([x, y, z, w], i) => { const m = add(new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, 0.06), ti), 0.3 + i * 0.03); m.position.set(x, y, z); m.userData.rest = m.position.clone(); });
  // UI panels (glass with interface)
  const panelMat = (kind) => new THREE.MeshPhysicalMaterial({ map: tex(uiCanvas(kind, theme)), transparent: true, roughness: 0.15, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide });
  const pProduct = add(new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.33), panelMat('product')), 0.38, 0.9); pProduct.position.set(-0.45, 0.45, -0.6); pProduct.rotation.y = 0.18; pProduct.userData.rest = pProduct.position.clone();
  const pWorkflow = add(new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.2), panelMat('workflow')), 0.46, 0.9); pWorkflow.position.set(1.1, 1.3, 0.3); pWorkflow.rotation.y = -0.35; pWorkflow.userData.rest = pWorkflow.position.clone();
  [pProduct, pWorkflow].forEach((pnl) => { const l = new THREE.LineSegments(new THREE.EdgesGeometry(pnl.geometry), new THREE.LineBasicMaterial({ color: 0xff5c35, transparent: true, opacity: 0.8 })); pnl.add(l); });
  // vermilion data flow (tubes with a travelling pulse)
  const dashT = tex(dashCanvas()); dashT.wrapS = THREE.RepeatWrapping; dashT.repeat.set(3, 1);
  const flowMat = new THREE.MeshBasicMaterial({ map: dashT, transparent: true, toneMapped: false, depthWrite: false });
  const curves = [
    [[-1.4, -1.1, 0.9], [-1.4, -1.1, -0.2], [-0.6, -1.1, -0.2], [-0.6, -0.2, -0.55], [-0.6, 0.0, -0.55]],
    [[1.6, -1.1, 0.9], [0.9, -1.1, 0.9], [0.9, -0.25, 0.4], [1.05, 0.75, 0.25]],
    [[-0.2, -1.1, 0.9], [-0.2, -0.25, 0.2], [0.4, 0.75, 0.1], [0.8, 1.2, 0.2]],
  ];
  curves.forEach((pts, i) => { const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.1); const m = add(new THREE.Mesh(new THREE.TubeGeometry(cv, 80, 0.022, 8, false), flowMat), 0.5 + i * 0.06, 0); });
  const anchorsLocal = [
    { id: 'interface', code: 'A.01', t: 'Interface', at: new THREE.Vector3(-1.3, 1.1, -0.5) },
    { id: 'dataflow', code: 'A.02', t: 'Data flow', at: new THREE.Vector3(-1.4, -1.1, 0.6) },
    { id: 'workflow', code: 'A.03', t: 'AI workflow', at: new THREE.Vector3(1.75, 1.7, 0.2) },
    { id: 'product', code: '', t: 'Digital product (exploded)', at: new THREE.Vector3(2.0, -0.6, 1.0) },
  ];
  let p = 0;
  return {
    group,
    setTheme(th) { if (th === curTheme) return; curTheme = th; edgeMat.color.set(th === 'dark' ? 0xf3f1eb : 0x101114); pProduct.material.map = tex(uiCanvas('product', th)); pWorkflow.material.map = tex(uiCanvas('workflow', th)); pProduct.material.needsUpdate = pWorkflow.material.needsUpdate = true; },
    update(prog, t) {
      p = prog; group.visible = p > 0.01;
      dashT.offset.x = -t * 0.35;
      for (const m of items) {
        const k = Math.min(1, Math.max(0, (p - m.userData.delay * 0.7) / 0.45)); const e = k * k * (3 - 2 * k);
        m.position.copy(m.userData.rest); m.position.y -= (1 - e) * m.userData.rise; m.scale.setScalar(0.001 + 0.999 * e);
      }
    },
    anchors() { return p < 0.6 ? [] : anchorsLocal.map((a) => ({ ...a, world: a.at.clone().applyMatrix4(group.matrixWorld) })); },
  };
}
