import '@fontsource/space-grotesk/latin-500.css';
import '@fontsource/space-grotesk/latin-600.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import './style.css';
import gsap from 'gsap';
import Lenis from 'lenis';
import { Stage, CATEGORIES } from './stage.js';

const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(location.search).has('reduced');
const params = new URLSearchParams(location.search);
const variant = (params.get('variant') || 'C').toUpperCase();
const sections = [...document.querySelectorAll('.chapter')];
const header = document.querySelector('.site-header');
const navLinks = [...document.querySelectorAll('.chapters a')];
const progressBar = document.querySelector('.progress span');
const stageEl = document.getElementById('stage');
const svg = document.getElementById('blueprint');
const annoLayer = document.getElementById('annotations');
const partsList = document.getElementById('parts-list');
const aperture = document.getElementById('aperture');
const apertureOut = document.getElementById('aperture-out');
const themeBtn = document.querySelector('.theme-toggle');

// ------------------------------------------------------------------ theme
const toneOf = (surface) => ((surface === 'inverse') !== (root.dataset.theme === 'light') ? 1 : 0); // 1 = ivory
function syncThemeUI() {
  const light = root.dataset.theme === 'light';
  themeBtn.setAttribute('aria-pressed', String(light));
  themeBtn.setAttribute('aria-label', light ? 'Dark theme' : 'Light theme');
  document.querySelector('meta[name="theme-color"]').content = light ? '#f3f1eb' : '#101114';
}
function setTheme(next, origin) {
  const apply = () => { root.dataset.theme = next; try { localStorage.setItem('ib-theme', next); } catch (e) {} syncThemeUI(); measure(); frame(true); };
  // Circular reveal: every pixel is either the old or the new theme, never a
  // blended mid-grey, so text contrast holds throughout the transition.
  if (document.startViewTransition && !reduced) {
    const r = origin.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2;
    root.style.setProperty('--vt-x', x + 'px'); root.style.setProperty('--vt-y', y + 'px');
    root.style.setProperty('--vt-r', Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 'px');
    document.startViewTransition(apply);
  } else apply();
}
themeBtn.addEventListener('click', () => setTheme(root.dataset.theme === 'light' ? 'dark' : 'light', themeBtn));
syncThemeUI();

// ------------------------------------------------------------------ layout measurements
let rects = [], anchors = [], holds = [], bp = 'd';
function breakpoint() { return innerWidth >= 1280 ? 'd' : innerWidth >= 1024 ? 'l' : innerWidth >= 768 ? 't' : 'm'; }
function measure() {
  bp = breakpoint();
  const vh = innerHeight, y0 = scrollY;
  anchors = sections.map((s, i) => (i === 0 ? 0 : Math.max(0, s.offsetTop - vh * 0.38)));
  holds = sections.map((s, i) => {
    if (i >= sections.length - 1) return 0.1;
    const seg = anchors[i + 1] - anchors[i]; const extra = s.offsetHeight - vh;
    return Math.min(0.7, Math.max(0.08, extra / Math.max(1, seg)));
  });
  rects = sections.map((s) => [s.offsetTop - y0, s.offsetTop + s.offsetHeight - y0, toneOf(s.dataset.surface)]);
  // mobile composition: the object owns the free band between the header and
  // the docked copy of each chapter, sized to fill it (exploded/burst states
  // are wider than the assembled sphere, so they get a smaller share).
  if (bp === 'm' && stage) {
    const headerH = 56, vw = innerWidth;
    const share = [1, 1, 0.82, 0.95, 0.7, 0.9];
    stage.dynComp = sections.map((sec, i) => {
      const wrap = sec.querySelector('.wrap'); const first = wrap.firstElementChild;
      const top = first.getBoundingClientRect().top - wrap.getBoundingClientRect().top;
      const a = headerH + 10, b = Math.max(a + vh * 0.22, top - 14);
      const r = Math.min((b - a) / 2, vw * 0.46) * share[i];
      return { x: 0, y: 0.5 - (a + b) / 2 / vh, s: Math.max(0.3, r / (0.34 * vw)) };
    });
  }
}
function chapterAt(y) {
  for (let i = 0; i < anchors.length - 1; i++) {
    if (y < anchors[i + 1]) {
      const t = (y - anchors[i]) / Math.max(1, anchors[i + 1] - anchors[i]);
      const h = holds[i]; const e = Math.min(1, Math.max(0, (t - h) / (0.94 - h)));
      return i + e * e * (3 - 2 * e);
    }
  }
  return anchors.length - 1;
}

// ------------------------------------------------------------------ WebGL stage
let stage = null;
function webglOK() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2')); } catch (e) { return false; } }
if (webglOK()) {
  stage = new Stage(document.getElementById('stage-canvas'), { variant, reduced, quality: params.get('q') });
  stage.load(`/models/sculpture-${/^[ABC]$/.test(variant) ? variant : 'C'}.web.glb`).then(() => { buildAnnotations(); startIntro(); }).catch((e) => { console.error(e); root.classList.add('no-webgl'); });
} else root.classList.add('no-webgl');

// ------------------------------------------------------------------ scroll
let lenis = null, scrollYNow = 0, chapter = 0, override = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9 });
  lenis.on('scroll', (e) => { scrollYNow = e.scroll; });
}
addEventListener('scroll', () => { if (!lenis) scrollYNow = scrollY; }, { passive: true });
navLinks.concat([...document.querySelectorAll('a[href^="#"]')]).forEach((a) => a.addEventListener('click', (e) => {
  const id = a.getAttribute('href'); const el = document.querySelector(id); if (!el) return;
  e.preventDefault();
  if (lenis) lenis.scrollTo(el, { duration: 1.6, easing: (t) => 1 - Math.pow(1 - t, 4) }); else el.scrollIntoView();
  const focusTarget = el.querySelector('h1, h2'); if (focusTarget) { focusTarget.setAttribute('tabindex', '-1'); setTimeout(() => focusTarget.focus({ preventScroll: true }), lenis ? 1200 : 0); }
}));

// ------------------------------------------------------------------ interactions
let dragging = false, lastX = 0, lastY = 0, downX = 0;
stageEl.addEventListener('pointerdown', (e) => {
  dragging = true; lastX = downX = e.clientX; lastY = e.clientY; stageEl.setPointerCapture(e.pointerId); stageEl.classList.add('dragging');
  if (stage) stage.dragging = true;
});
stageEl.addEventListener('pointermove', (e) => {
  if (stage && e.pointerType === 'mouse') stage.setPointer(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5);
  if (dragging && stage) {
    const dx = e.clientX - lastX; lastX = e.clientX; lastY = e.clientY;
    stage.userYaw += dx * 0.0085; stage.yawVel = dx * 0.5;
  } else if (stage && e.pointerType === 'mouse' && Math.abs(chapter - 2) < 0.5) {
    setHover(stage.pick(e.clientX, e.clientY));
  }
});
const endDrag = (e) => {
  if (!dragging) return; dragging = false; stageEl.classList.remove('dragging'); if (stage) stage.dragging = false;
  if (Math.abs(e.clientX - downX) < 4 && stage && Math.abs(chapter - 2) < 0.5) { const c = stage.pick(e.clientX, e.clientY); setFocus(c && c === focusCat ? null : c); }
};
stageEl.addEventListener('pointerup', endDrag); stageEl.addEventListener('pointercancel', endDrag);
stageEl.addEventListener('pointerleave', () => { if (stage) { stage.setPointer(0, 0); setHover(null); } });
// Wheel over the full-screen stage must still scroll the page
stageEl.addEventListener('wheel', () => {}, { passive: true });
stageEl.addEventListener('keydown', (e) => {
  if (!stage) return;
  if (e.key === 'ArrowLeft') { stage.nudgeYaw(-2.4); e.preventDefault(); }
  else if (e.key === 'ArrowRight') { stage.nudgeYaw(2.4); e.preventDefault(); }
  else if (e.key === 'ArrowUp') { stage.userTilt = Math.max(-0.6, stage.userTilt - 0.12); e.preventDefault(); }
  else if (e.key === 'ArrowDown') { stage.userTilt = Math.min(0.6, stage.userTilt + 0.12); e.preventDefault(); }
  else if (e.key === ' ' || e.key === 'Enter') { setAperture(stage.aperture > 0.5 ? 0.1 : 1); e.preventDefault(); }
});
function setAperture(v) {
  aperture.value = Math.round(v * 100); apertureOut.textContent = aperture.value + '%';
  aperture.style.setProperty('--fill', aperture.value + '%'); if (stage) stage.aperture = v;
}
aperture.addEventListener('input', () => setAperture(aperture.value / 100));
setAperture(0.6);

// ------------------------------------------------------------------ Living Blueprint annotations
let hoverCat = null, focusCat = null; const callouts = new Map(); const listButtons = new Map();
function setHover(c) { hoverCat = c; if (stage) stage.hover = c; stageEl.style.cursor = c ? 'pointer' : ''; }
function setFocus(c) {
  focusCat = c; if (stage) stage.focusCat = c;
  for (const [id, b] of callouts) b.setAttribute('aria-pressed', String(id === c));
  for (const [id, b] of listButtons) b.setAttribute('aria-pressed', String(id === c));
}
function buildAnnotations() {
  const present = CATEGORIES.filter((c) => stage.categories.has(c.id));
  present.forEach((c, i) => {
    const n = String(i + 1).padStart(2, '0');
    const li = document.createElement('li');
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', 'false');
    b.innerHTML = `<span class="n">${n}</span><span class="t">${c.t}</span><span class="d">${c.d}</span>`;
    b.setAttribute('aria-label', `${c.t}: ${c.d}`);
    b.addEventListener('mouseenter', () => setHover(c.id)); b.addEventListener('mouseleave', () => setHover(null));
    b.addEventListener('focus', () => setHover(c.id)); b.addEventListener('blur', () => setHover(null));
    b.addEventListener('click', () => setFocus(focusCat === c.id ? null : c.id));
    li.appendChild(b); partsList.appendChild(li); listButtons.set(c.id, b);
    const co = document.createElement('button'); co.type = 'button'; co.className = 'callout'; co.tabIndex = -1; co.setAttribute('aria-hidden', 'true');
    co.innerHTML = `<i>${n}</i><b>${c.t}</b>`; co.dataset.cat = c.id;
    co.addEventListener('mouseenter', () => setHover(c.id)); co.addEventListener('mouseleave', () => setHover(null));
    co.addEventListener('click', () => setFocus(focusCat === c.id ? null : c.id));
    annoLayer.appendChild(co); callouts.set(c.id, co);
  });
}
const NS = 'http://www.w3.org/2000/svg';
function drawBlueprint(vis) {
  if (!stage || !stage.ready) return;
  svg.style.opacity = vis;
  annoLayer.dataset.surface = sections[2].dataset.surface; // callouts take the System surface tokens
  const tone = stage.toneCur > 0.5;
  const ink = tone ? 'rgba(16,17,20,.55)' : 'rgba(243,241,235,.55)';
  const acc = tone ? '#c23a17' : '#ff5c35';
  let html = '';
  if (vis > 0.01) {
    const { cx, cy, r } = stage.screenRadius(); const wide = bp === 'd' || bp === 'l'; const R = r * 1.12;
    html += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${ink}" stroke-width="1" stroke-dasharray="2 6"/>`;
    html += `<line x1="${cx - R - 18}" y1="${cy}" x2="${cx + R + 18}" y2="${cy}" stroke="${ink}" stroke-width="1" stroke-dasharray="1 5"/>`;
    html += `<line x1="${cx}" y1="${cy - R - 18}" x2="${cx}" y2="${cy + R + 18}" stroke="${ink}" stroke-width="1" stroke-dasharray="1 5"/>`;
    if (wide) html += `<text x="${cx - R * 0.7}" y="${cy + R + 34}" fill="${ink}" font-family="IBM Plex Mono" font-size="10" letter-spacing="1.2">FIG.02 · EXPLODED ASSEMBLY · ${stage.parts.length} PARTS</text>`;
  }
  const desktop = bp === 'd' || bp === 'l';
  const anchorsNow = [];
  for (const [id, co] of callouts) {
    const a = stage.anchor(id); if (!a) continue; anchorsNow.push({ id, co, a });
  }
  // desktop: callouts stacked in a column left of the object with elbow leaders
  if (desktop) {
    const { cx, r } = stage.screenRadius();
    const colX = Math.max(24, cx - r * 1.55 - 170);
    anchorsNow.sort((p, q) => p.a.screen.y - q.a.screen.y);
    const top = innerHeight * 0.24, gap = Math.min(58, (innerHeight * 0.56) / Math.max(1, anchorsNow.length - 1));
    anchorsNow.forEach((o, i) => {
      const y = top + i * gap; const w = o.co.offsetWidth || 120;
      o.co.classList.remove('dot'); o.co.style.transform = `translate(${colX}px, ${y - 13}px)`;
      const x1 = colX + w + 6, ax = o.a.screen.x, ay = o.a.screen.y, ex = ax - Math.min(60, Math.abs(ax - x1) * 0.35);
      if (vis > 0.01) {
        const on = o.id === focusCat || o.id === hoverCat;
        html += `<polyline points="${x1},${y} ${ex},${y} ${ax},${ay}" fill="none" stroke="${on ? acc : ink}" stroke-width="${on ? 1.5 : 1}"/>`;
        html += `<circle cx="${ax}" cy="${ay}" r="${on ? 4.5 : 3}" fill="${on ? acc : 'none'}" stroke="${on ? acc : ink}" stroke-width="1"/>`;
      }
    });
  } else {
    // tablet/mobile: numbered markers sit on the parts; the list lives in the copy
    // tablet/mobile: no floating labels (they cluster on a small object); the
    // parts list in the copy drives the highlight instead, plus one marker for the focused part
    const f = anchorsNow.find((o) => o.id === (focusCat || hoverCat));
    if (f && vis > 0.01) html += `<circle cx="${f.a.screen.x}" cy="${f.a.screen.y}" r="7" fill="none" stroke="${acc}" stroke-width="1.5"/><circle cx="${f.a.screen.x}" cy="${f.a.screen.y}" r="2.5" fill="${acc}"/>`;
  }
  svg.innerHTML = html;
  for (const o of anchorsNow) o.co.classList.toggle('on', desktop && vis > 0.35);
  annoLayer.style.pointerEvents = 'none';
  for (const o of anchorsNow) o.co.style.pointerEvents = desktop && vis > 0.35 ? 'auto' : 'none';
}

// ------------------------------------------------------------------ contrast guarantee
// Any copy block the object overlaps gets a solid surface pane behind it.
const copies = [...document.querySelectorAll('.copy')];
function veilCopies() {
  const { cx, cy, r } = stage.screenRadius(); const R = r * (1 + stage.cur.explode * 0.45 + stage.cur.burst * 0.6);
  for (const el of copies) {
    const b = el.getBoundingClientRect();
    if (b.bottom < 0 || b.top > innerHeight) { el.classList.remove('veil'); continue; }
    const nx = Math.max(b.left, Math.min(cx, b.right)), ny = Math.max(b.top, Math.min(cy, b.bottom));
    el.classList.toggle('veil', Math.hypot(nx - cx, ny - cy) < R * 0.92);
  }
}

// ------------------------------------------------------------------ intro (cinematic hero)
function startIntro() {
  const lines = document.querySelectorAll('.hero .line > span');
  const reveals = document.querySelectorAll('.hero .reveal');
  if (reduced) { stage.intro = 1; return; }
  const tl = gsap.timeline({ defaults: { ease: 'power4.out' } });
  tl.to(stage, { intro: 1, duration: 3.0, ease: 'power2.inOut' }, 0)
    .from(lines, { yPercent: 110, duration: 1.3, stagger: 0.1 }, 1.05)
    .from(reveals, { opacity: 0, y: 14, duration: 1.0, stagger: 0.08, ease: 'power3.out' }, 1.6);
  window.__intro = tl;
}
if (!stage) { /* no WebGL: still reveal copy */ }

// ------------------------------------------------------------------ frame loop
let lastHeaderSurface = null;
function frame(force) {
  const y = lenis ? scrollYNow : scrollY;
  // live rects (positions relative to viewport)
  // live layout, not a scroll variable: the backdrop edge can never drift from the DOM
  rects = sections.map((s) => { const b = s.getBoundingClientRect(); return [b.top, b.bottom, toneOf(s.dataset.surface)]; });
  chapter = override != null ? override : chapterAt(y);
  // header: adopt the surface under it so its text never sits on the wrong tone
  const under = sections.find((s, i) => rects[i][0] <= 32 && rects[i][1] > 32) || sections[0];
  if (under.dataset.surface !== lastHeaderSurface) { header.dataset.surface = under.dataset.surface; lastHeaderSurface = under.dataset.surface; }
  header.classList.toggle('scrolled', y > 8);
  const max = document.documentElement.scrollHeight - innerHeight;
  progressBar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
  const cur = Math.round(Math.min(4, chapter));
  navLinks.forEach((a) => (a.dataset.ch == cur ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current')));
  if (stage && stage.ready) {
    stage.setChapter(Math.min(5, chapter), bp, rects);
    if (force === true) stage.snap();
    stage.render();
    drawBlueprint(Math.max(0, 1 - Math.abs(chapter - 2) / 0.45));
    veilCopies();
  } else if (stage) stage.render();
}
function loop(time) { if (lenis) lenis.raf(time); frame(); requestAnimationFrame(loop); }
measure(); addEventListener('resize', measure);
if (stage) {
  // the drawing buffer always matches the canvas' real box (no stretch, no gap)
  const cv = document.getElementById('stage-canvas');
  const fit = () => { stage.resize(cv.clientWidth, cv.clientHeight); measure(); };
  new ResizeObserver(fit).observe(cv); fit();
}
requestAnimationFrame(loop);
document.fonts?.ready.then(measure);

// ------------------------------------------------------------------ hooks for automated capture
window.__lab = {
  get ready() { return !!(stage && stage.ready); },
  stage: () => stage,
  goto(c) {
    // integer chapter: frame the section itself; fractional: a point mid-transition
    const i = Math.floor(c), f = c - i, s = sections[Math.min(i, sections.length - 1)];
    let y;
    if (f === 0) y = i === 0 ? 0 : s.offsetTop + Math.max(0, s.offsetHeight - innerHeight) * 0.35;
    else { const a = anchors[i], b = anchors[Math.min(i + 1, anchors.length - 1)], h = holds[i] || 0; y = a + (b - a) * (h + f * (0.94 - h)); }
    y = Math.min(y, document.documentElement.scrollHeight - innerHeight);
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo(0, y);
    scrollYNow = y; override = c; frame(true); return y;
  },
  release() { override = null; },
  introAt(p) { if (window.__intro) window.__intro.pause().progress(p); override = 0; frame(true); },
  finishIntro() { if (window.__intro) window.__intro.progress(1); if (stage) stage.intro = 1; },
  setTheme(t) { root.dataset.theme = t; syncThemeUI(); measure(); frame(true); },
  stats() { const r = stage?.renderer.info.render; return { calls: r?.calls, triangles: r?.triangles, dpr: stage?.dpr, parts: stage?.parts.length, lowPowerSteps: stage?.lowPowerSteps, tier: stage?.tier, gpu: stage?.gpu }; },
};
