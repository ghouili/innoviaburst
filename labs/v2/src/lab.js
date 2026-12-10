import './page.js';
import { t } from './i18n.js';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { osReduced as reduced, motionPaused } from './chrome.js';
const visible = new Map();
const watch = (el, key) => new IntersectionObserver(([e]) => visible.set(key, e.isIntersecting), { rootMargin: '80px' }).observe(el);

/* ================================================================ 001 Kinetic Form
   One closed ribbon swept along a looping curve. The twist is a whole number of half turns,
   so the ribbon always closes on itself (odd values give a Möbius strip). */
function kinetic() {
  const host = document.getElementById('kinetic'), canvas = document.getElementById('kinetic-canvas');
  let renderer;
  // CPU renderers (Windows Basic Render Driver, SwiftShader, llvmpipe): smaller buffer, no antialiasing, and frames only when something moved
  let soft = false; try { const c = document.createElement('canvas'), g = c.getContext('webgl2') || c.getContext('webgl'), d = g && g.getExtension('WEBGL_debug_renderer_info'); soft = !!d && /Basic Render Driver|SwiftShader|llvmpipe|Software|WARP/i.test(g.getParameter(d.UNMASKED_RENDERER_WEBGL)); g?.getExtension('WEBGL_lose_context')?.loseContext(); } catch (e) {}
  const calm = () => reduced || soft || motionPaused(); let lastKey = '', still = 0;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: !soft, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { host.classList.add('no-gl'); return; }
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); host.classList.add('no-gl'); }); canvas.addEventListener('webglcontextrestored', () => host.classList.remove('no-gl'));
  renderer.setPixelRatio(soft ? 0.75 : Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.1;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 4 / 3, 0.1, 50); cam.position.set(0, 0.5, 6.4); cam.lookAt(0, 0, 0);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(-3, 4, 5); scene.add(key);
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xbfc4ca, metalness: 1, roughness: 0.3, side: THREE.DoubleSide, clearcoat: 0.25 });
  const edgeMat = new THREE.LineBasicMaterial({ color: 0xff5c35, toneMapped: false });
  const group = new THREE.Group(); scene.add(group);
  let mesh, edge; const P = { twist: 3, width: 0.26, speed: 0.4 };

  const curve = (u) => new THREE.Vector3(1.7 * Math.cos(u), 0.85 * Math.sin(2 * u), 1.05 * Math.sin(u));
  function build() {
    if (mesh) { mesh.geometry.dispose(); group.remove(mesh); edge.geometry.dispose(); group.remove(edge); }
    const NU = 420, NV = 10, pos = [], idx = [], ed = [];
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= NU; i++) {
      const u = (i / NU) * Math.PI * 2, c = curve(u), t = curve(u + 1e-3).sub(c).normalize();
      const n = new THREE.Vector3().crossVectors(t, up).normalize(), b = new THREE.Vector3().crossVectors(n, t);
      const th = (P.twist * u) / 2, d = n.multiplyScalar(Math.cos(th)).add(b.multiplyScalar(Math.sin(th)));
      for (let j = 0; j <= NV; j++) { const v = (j / NV - 0.5) * 2 * P.width; pos.push(c.x + d.x * v, c.y + d.y * v, c.z + d.z * v); }
      const e = c.clone().addScaledVector(d, P.width * 1.002); ed.push(e.x, e.y, e.z);
    }
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b2 = a + NV + 1; idx.push(a, b2, a + 1, b2, b2 + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    mesh = new THREE.Mesh(g, mat); group.add(mesh);
    edge = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(ed, 3)), edgeMat); group.add(edge);
  }
  build();

  const bind = (id, fn) => { const el = document.getElementById(id), out = el.nextElementSibling; el.addEventListener('input', () => { out.value = el.value; fn(+el.value); }); };
  bind('k-twist', (v) => { P.twist = v; build(); });
  bind('k-width', (v) => { P.width = v / 100; build(); });
  bind('k-speed', (v) => { P.speed = v / 100; });

  // drag and keys turn the form; it eases back to its own slow motion
  let yaw = 0.4, pitch = 0.25, vel = 0, drag = null;
  host.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; host.setPointerCapture(e.pointerId); });
  host.addEventListener('pointermove', (e) => { if (!drag) return; vel = (e.clientX - drag.x) * 0.006; yaw += vel; pitch = Math.max(-0.8, Math.min(0.9, pitch + (e.clientY - drag.y) * 0.004)); drag = { x: e.clientX, y: e.clientY }; });
  const end = () => { drag = null; }; host.addEventListener('pointerup', end); host.addEventListener('pointercancel', end);
  host.addEventListener('keydown', (e) => { const k = { ArrowLeft: -0.25, ArrowRight: 0.25 }[e.key]; if (k) { yaw += k; e.preventDefault(); } if (e.key === 'ArrowUp') { pitch -= 0.15; e.preventDefault(); } if (e.key === 'ArrowDown') { pitch += 0.15; e.preventDefault(); } });

  const fit = () => { const r = host.getBoundingClientRect(); renderer.setSize(r.width, r.height, false); cam.aspect = r.width / Math.max(1, r.height); cam.updateProjectionMatrix(); };
  new ResizeObserver(fit).observe(host); fit(); watch(host, 'k');
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(0.05, clock.getDelta());
    if (visible.get('k') === false || document.hidden) return;
    if (!drag) { vel *= Math.exp(-dt * 3); if (Math.abs(vel) < 1e-4) vel = 0; yaw += vel + (calm() ? 0 : dt * P.speed * 0.6); }
    group.rotation.set(pitch, yaw, Math.sin(clock.elapsedTime * 0.3) * (calm() ? 0 : 0.06));
    // nothing plays by itself here: skip the draw until the object, its settings, the size or the theme change
    if (calm()) { const k = `${pitch.toFixed(4)}|${yaw.toFixed(4)}|${canvas.width}x${canvas.height}|${document.documentElement.dataset.theme}|${JSON.stringify(P)}|${renderer.info.memory.geometries}`; if (k === lastKey && ++still > 20) return; if (k !== lastKey) still = 0; lastKey = k; }
    renderer.render(scene, cam);
  });
  if (new URLSearchParams(location.search).has('debug') || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) window.__labKinetic = { renderer }; // QA hook: local or ?debug only
}

/* ================================================================ 002 Automation Playground (illustrative, DOM only) */
function playground() {
  document.querySelectorAll('.pg-row').forEach((row) => row.addEventListener('click', (e) => {
    const b = e.target.closest('.chip'); if (!b) return;
    row.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === b))); draw();
  }));
  const flow = document.getElementById('pg-flow'), run = document.getElementById('pg-run');
  const pick = (g) => document.querySelector(`[data-group="${g}"] [aria-pressed="true"]`).textContent;
  function draw(active = -1) {
    const s = [pick('when'), pick('ai'), pick('then')];
    flow.innerHTML = s.map((t, i) => `<span class="step${i === active ? ' run' : ''}">${t}</span>`).join('<span class="arrow" aria-hidden="true">→</span>');
  }
  draw();
  const wait = (ms) => new Promise((r) => setTimeout(r, reduced ? 0 : ms));
  run.addEventListener('click', async () => {
    run.disabled = true;
    for (let i = 0; i < 3; i++) { draw(i); await wait(900); }
    draw(); flow.insertAdjacentHTML('beforeend', `<span class="arrow" aria-hidden="true">·</span><span class="note">${t('Done in a simulated run. Nothing was sent.')}</span>`);
    run.disabled = false;
  });
}

/* ================================================================ 003 Material Study: procedural perforated titanium (raw WebGL) */
function material() {
  const host = document.getElementById('material'), canvas = document.getElementById('material-canvas');
  const gl = canvas.getContext('webgl', { premultipliedAlpha: false, antialias: false });
  if (!gl) { host.classList.add('no-gl'); return; }
  const vs = 'attribute vec2 p; varying vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }';
  const fs = `precision highp float; varying vec2 v; uniform vec2 res, mouse; uniform float t, holes, brush, energy, light;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n1(float x){ float i = floor(x), f = fract(x); return mix(h(vec2(i, 0.)), h(vec2(i + 1., 0.)), smoothstep(0., 1., f)); }
  void main(){
    vec2 uv = v; float asp = res.x / res.y; vec2 q = vec2(uv.x * asp, uv.y);
    // brushed metal: fine streaks along x
    float streak = n1(q.y * 900.) * .6 + n1(q.y * 220. + 3.) * .4;
    float tone = mix(.62, .82, uv.y) + (streak - .5) * .22 * brush;
    // anisotropic highlight that follows the pointer
    float hl = exp(-pow((q.x - mouse.x * asp) * 2.2, 2.)) * (.55 + .45 * streak * brush);
    vec3 ti = mix(vec3(.36, .38, .41), vec3(.86, .88, .9), clamp(tone + hl * .45, 0., 1.));
    // perforation: staggered rows of round holes
    vec2 g = q * holes; float row = floor(g.y); g.x += mod(row, 2.) * .5;
    vec2 c = fract(g) - .5; float d = length(c);
    float r = .26, hole = smoothstep(r, r - .03, d), bevel = smoothstep(r + .07, r, d) * (1. - hole);
    float pulse = .75 + .25 * sin(t * 1.6 - uv.x * 4.);
    float glow = exp(-length(uv - vec2(mouse.x, .5)) * 2.2);
    vec3 behind = mix(vec3(.06), vec3(1., .36, .21) * (1.4 * pulse), energy * (.35 + .65 * glow));
    vec3 col = mix(ti * (1. - bevel * .45), behind, hole);
    col = mix(col, col * vec3(1.02, 1.0, .98), light);
    gl_FragColor = vec4(col, 1.);
  }`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = Object.fromEntries(['res', 'mouse', 't', 'holes', 'brush', 'energy', 'light'].map((k) => [k, gl.getUniformLocation(pr, k)]));
  const S = { holes: 18, brush: 0.6, energy: 0.55, mx: 0.62, tx: 0.62 };
  const bind = (id, fn) => { const el = document.getElementById(id), out = el.nextElementSibling; el.addEventListener('input', () => { out.value = el.value; fn(+el.value); }); };
  bind('m-holes', (x) => { S.holes = x; }); bind('m-brush', (x) => { S.brush = x / 100; }); bind('m-energy', (x) => { S.energy = x / 100; });
  host.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' && !e.pressure) return; const r = host.getBoundingClientRect(); S.tx = (e.clientX - r.left) / r.width; });
  host.addEventListener('pointerdown', (e) => { const r = host.getBoundingClientRect(); S.tx = (e.clientX - r.left) / r.width; });
  const fit = () => { const r = host.getBoundingClientRect(), d = Math.min(devicePixelRatio, 1.5); canvas.width = r.width * d; canvas.height = r.height * d; gl.viewport(0, 0, canvas.width, canvas.height); };
  new ResizeObserver(fit).observe(host); fit(); watch(host, 'm');
  const t0 = performance.now();
  const loop = () => {
    requestAnimationFrame(loop); if (visible.get('m') === false || document.hidden) return;
    S.mx += (S.tx - S.mx) * 0.08;
    gl.uniform2f(U.res, canvas.width, canvas.height); gl.uniform2f(U.mouse, S.mx, 0.5); gl.uniform1f(U.t, reduced || motionPaused() ? 0 : (performance.now() - t0) / 1000);
    gl.uniform1f(U.holes, S.holes); gl.uniform1f(U.brush, S.brush); gl.uniform1f(U.energy, S.energy); gl.uniform1f(U.light, document.documentElement.dataset.theme === 'light' ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  loop();
}

kinetic(); playground(); material();
