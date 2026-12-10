import '@fontsource/space-grotesk/latin-500.css';
import { t } from './i18n.js';
import '@fontsource/space-grotesk/latin-600.css';
import '@fontsource/space-grotesk/latin-700.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import './style.css';
import './home-bands.css';
import gsap from 'gsap';
import Lenis from 'lenis';
import { PARTS } from './parts.js';
import { initChrome, motionPaused } from './chrome.js';

const root = document.documentElement;
const params = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || params.has('reduced');
// QA hooks (window.__lab, __intro) exist only on localhost or with ?debug in the URL
const DEBUG = params.has('debug') || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
const variant = /^[123]$/.test(params.get('variant') || '') ? params.get('variant') : '1';
const sections = [...document.querySelectorAll('.chapter')];
const header = document.querySelector('.site-header');
const railLinks = [...document.querySelectorAll('.rail a')], railEl = document.querySelector('.rail');
const stageEl = document.getElementById('stage');
const svg = document.getElementById('blueprint');
const annoLayer = document.getElementById('annotations');
const partsList = document.getElementById('parts-list');
const themeBtn = document.querySelector('.theme-toggle');
const poster = document.getElementById('poster-img');
let stage = null;

// ------------------------------------------------------------------ theme (the whole page follows the user's choice)
function syncTheme() {
  const light = root.dataset.theme === 'light';
  themeBtn.setAttribute('aria-pressed', String(light)); themeBtn.setAttribute('aria-label', t(light ? 'Switch to dark theme' : 'Switch to light theme'));
  document.querySelector('meta[name="theme-color"]').content = light ? '#f3f1eb' : '#101114';
  poster.src = `/posters/hero-${light ? 'light' : 'dark'}.webp`;
  if (stage) stage.setTheme(root.dataset.theme);
}
function setTheme(next, origin) {
  const apply = () => { root.dataset.theme = next; try { localStorage.setItem('ib-theme', next); } catch (e) {} syncTheme(); if (stage) { stage.toneCur = next === 'light' ? 1 : 0; frame(true); } };
  if (document.startViewTransition && !reduced && origin) {
    const r = origin.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2;
    root.style.setProperty('--vt-x', x + 'px'); root.style.setProperty('--vt-y', y + 'px'); root.style.setProperty('--vt-r', Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 'px');
    document.startViewTransition(apply);
  } else apply();
}
initChrome({ themeHandler: setTheme });

// ------------------------------------------------------------------ layout
let anchors = [], holds = [], bp = 'd', dyn = null;
// bands: solid content blocks that sit inside a chapter, after its .wrap. They make the section taller,
// so the chapter keeps its object until the band has scrolled past and the next chapter enters the screen.
const bandEls = [...document.querySelectorAll('main .band')];
const ownBand = (s) => s.querySelector(':scope > .band');
const stageH = (s) => { const b = ownBand(s); return b ? b.offsetTop : s.offsetHeight; }; // chapter height without its bands
let bandRuns = [], maxScroll = 1, rulerLen = 0, labelMinX = 12; // bandRuns: document [top, bottom] of each run of touching bands
const rulerEl = document.querySelector('.ruler'), rulerMark = document.getElementById('ruler-mark'), sheetTag = document.getElementById('sheet-tag');
const bandAt = (docY) => { for (const r of bandRuns) if (docY >= r[0] && docY <= r[1]) return true; return false; };
const breakpoint = () => (innerWidth >= 1280 ? 'd' : innerWidth >= 1024 ? 'l' : innerWidth >= 768 ? 't' : 'm');
let measured = false;
function measure() {
  const prevBp = bp; bp = breakpoint(); const vh = innerHeight;
  { const g = Math.min(64, Math.max(20, innerWidth * 0.042)); labelMinX = Math.max(g, (innerWidth - 1440) / 2 + g) + 24; } // callout labels stay clear of the left ruler: content edge + 24px
  anchors = sections.map((s, i) => (i === 0 ? 0 : Math.max(0, s.offsetTop - vh * 0.38)));
  snapPts = sections.map((x, i) => [i === 0 ? 0 : x.offsetTop, x.classList.contains('tall') || !!x.querySelector('.pin')]); // a chapter's rest position is its own top edge
  holds = sections.map((s, i) => (i >= sections.length - 1 ? 0.1 : Math.min(0.7, Math.max(0.08, (s.offsetHeight - vh) / Math.max(1, anchors[i + 1] - anchors[i])))));
  // the Product model stays whole for the whole pin; the explode finishes at 80% of it
  const pi = sections.findIndex((x) => x.id === 'product');
  if (bp !== 'm' && pi > 0 && pi < sections.length - 1) holds[pi] = Math.min(0.86, (vh * 0.38 + Math.max(0, sections[pi].offsetHeight - vh)) / Math.max(1, anchors[pi + 1] - anchors[pi]));
  // phones: nothing pins, so a chapter keeps its object until its own section is about half out of view
  if (bp === 'm') holds = sections.map((s, i) => (i >= sections.length - 1 ? 0.1 : Math.min(0.75, Math.max(0.08, (s.offsetHeight - vh * 0.55) / Math.max(1, anchors[i + 1] - anchors[i])))));
  // a chapter that owns a band holds until the top of the next chapter reaches the bottom of the screen,
  // so the move to the next object plays as the band scrolls away, never behind it
  sections.forEach((s, i) => { if (i < sections.length - 1 && ownBand(s)) holds[i] = Math.min(0.88, Math.max(0.08, (sections[i + 1].offsetTop - vh - anchors[i]) / Math.max(1, anchors[i + 1] - anchors[i]))); });
  const sy = scrollY; bandRuns = [];
  for (const b of bandEls) { const r = b.getBoundingClientRect(), top = r.top + sy, last = bandRuns[bandRuns.length - 1]; if (last && Math.abs(last[1] - top) < 2) last[1] = top + r.height; else bandRuns.push([top, top + r.height]); }
  maxScroll = Math.max(1, document.documentElement.scrollHeight - vh); rulerLen = rulerEl ? rulerEl.clientHeight : 0;
  dyn = null;
  if (bp === 'm') {
    // mobile: the sculpture owns a measured band in each chapter
    const vw = innerWidth, top = 60;
    dyn = sections.map((sec, i) => {
      let a, b;
      if (i === 0) { const st = sec.getBoundingClientRect().top; a = sec.querySelector('.lede').getBoundingClientRect().bottom - st + 8; b = sec.querySelector('.cta-row').getBoundingClientRect().top - st - 8 - 40; } // 40px lane under the object for the first-visit hint
      else { const w = sec.querySelector('.wrap'); a = top + 8; b = w.firstElementChild.getBoundingClientRect().top - w.getBoundingClientRect().top - 12; }
      const share = [1.08, 0.95, 0.9, 0.9, 0.95, 0.9][i];
      const r = Math.min((b - a) / 2, vw * 0.5) * share;
      return { x: 0, y: 0.5 - (a + b) / 2 / vh, s: Math.max(0.3, r / (0.3 * vw)) };
    });
    dyn.product = { x: -0.02, y: dyn[3].y, s: dyn[3].s * 0.85 };
    dyn[3] = { x: 0.62, y: dyn[3].y + 0.3, s: 0.001 }; // mobile product: the burst steps aside
  }
  // WGL-7: crossing a breakpoint (rotating a tablet, resizing a window) changes every section's height; land back on
  // the start of the chapter that was on screen instead of wherever the old scroll offset now falls
  if (measured && prevBp !== bp && override == null && !nav.busy) { const c = Math.round(chapter); if (c > 0 && sections[c]) requestAnimationFrame(() => navTo(sections[c], { instant: true, focus: false })); }
  measured = true;
}
// The mapping is linear: the stage damps it, a second ease here only hid the start of every move.
// seg keeps the raw position inside the current chapter (index, 0..1 through it, hold share, 0..1 through its move)
const seg = { i: 0, t: 0, h: 1, e: 0 };
function chapterAt(y) {
  for (let i = 0; i < anchors.length - 1; i++) if (y < anchors[i + 1]) { const t = (y - anchors[i]) / Math.max(1, anchors[i + 1] - anchors[i]); const h = holds[i]; const e = Math.min(1, Math.max(0, (t - h) / (0.94 - h))); seg.i = i; seg.t = t; seg.h = h; seg.e = e; return i + e; }
  seg.i = anchors.length - 1; seg.t = 0; seg.h = 1; seg.e = 0; return anchors.length - 1;
}
// scroll-driven turn: zero at both ends of every chapter, so it never jumps at an anchor
const TURN = [0, 0.25, 0.6, 0, 0.25, 0];
function scrollTurn() { const K = TURN[seg.i] || 0; if (!K) return 0; return seg.h <= 0.12 ? K * Math.sin(Math.PI * Math.min(1, seg.t)) : K * Math.min(1, seg.t / seg.h) * (1 - seg.e); }

// ------------------------------------------------------------------ stage
const webgl = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } })();
// three.js and the stage load after the page is up: the poster covers first paint
if (webgl) import('./burst-stage.js').then(({ BurstStage }) => {
  stage = new BurstStage(document.getElementById('stage-canvas'), { variant, reduced, quality: params.get('q') });
  const cvEl = document.getElementById('stage-canvas');
  // a lost GPU context: nothing is drawn, so nothing may point at the object (callouts, leaders, the hint)
  cvEl.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (stage) stage.lost = true; root.classList.remove('stage-ready'); root.classList.add('gl-lost'); clearBlueprint(); hideHint(); });
  cvEl.addEventListener('webglcontextrestored', () => { if (!stage) return; stage.lost = false; stage.restoreContext(); lastSig = ''; root.classList.remove('gl-lost'); root.classList.add('stage-ready'); frame(true); });
  stage.setTheme(root.dataset.theme);
  applyMotion();
  stage.toneCur = root.dataset.theme === 'light' ? 1 : 0; // start on the right backdrop, not a fade from graphite (grey wash on light)
  const boot = (attempt) => {
    // a hung model request should not leave the poster up forever: give it 25 s, then try once more
    const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('stage load timed out')), 25000));
    Promise.race([stage.load(), timeout]).then(() => { measure(); frame(true); requestAnimationFrame(() => root.classList.add('stage-ready')); setTimeout(() => root.classList.add('stage-live'), 900); startIntro(); })
      .catch((e) => { console.error(e); if (attempt === 0 && !stage.ready) { try { stage.renderer.dispose(); stage.renderer.forceContextLoss(); } catch (err) {} stage = new BurstStage(cvEl, { variant, reduced, quality: params.get('q') }); stage.setTheme(root.dataset.theme); stageFit = null; attachFit(); setTimeout(() => boot(1), 1200); } else if (!stage.ready) root.classList.add('no-webgl', 'stage-failed'); });
  };
  boot(0);
  attachFit();
}).catch((e) => { console.error(e); root.classList.add('no-webgl'); });
else root.classList.add('no-webgl');
syncTheme();

// the visitor's "Pause motion" choice: the stage stops its ambient motion (a CPU renderer never had any)
function applyMotion() { if (!stage) return; stage.reduced = reduced || motionPaused() || stage.tier === 'soft'; stage.active = true; lastSig = ''; }
addEventListener('ib-motion', applyMotion);

// ------------------------------------------------------------------ scroll
let lenis = null, scrollNow = 0, chapter = 0, override = null;
// ---- sections: the story moves in steps. Scroll decides WHICH chapter is on stage; the move between two chapters
// then plays as a short timed animation, so the page never rests halfway through a transformation.
const step = { shown: 0, from: 0, to: 0, t0: 0, dur: 0, init: false };
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function stepChapter(raw, now, snapNow) {
  // a chapter takes the stage when its section top comes within 45% of the screen from the top edge
  // (55% on the way back, so it cannot flicker). This keeps the outgoing object up until the next copy is on screen.
  const y = frameY, vh = innerHeight; let tgt = 0;
  for (let i = 1; i < sections.length; i++) { const top = sections[i].offsetTop; if (y >= top - vh * (i <= step.to ? 0.55 : 0.45)) tgt = i; }
  if (!step.init || snapNow) { step.init = true; step.shown = step.from = step.to = tgt; step.dur = 0; return tgt; }
  if (tgt !== step.to) {
    const fwd = tgt > step.to; step.from = step.shown; step.to = tgt; step.t0 = now; step.dur = reduced ? 180 : Math.min(1500, 900 * Math.sqrt(Math.abs(tgt - step.shown)));
    // scrolling forward into a chapter: carry the page the rest of the way on the same beat as the 3D move
    const top = sections[tgt].offsetTop; if (!reduced && fwd && top - y > 2 && top - y < vh * 0.5 && now - lastWheelT > 90) snapTo(top, now); // while the wheel is still turning, the idle snap below finishes the job (reduced motion always waits for the stop)
  }
  const p = step.dur ? Math.min(1, (now - step.t0) / step.dur) : 1;
  step.shown = step.from + (step.to - step.from) * easeIO(p);
  return step.shown;
}
// ---- soft snap: when scrolling stops near the start of a chapter, the page settles on it. Content bands scroll freely.
let snapPts = [], snapPrevY = -1, snapMoveT = 0, touching = false, snapBusyUntil = 0;
addEventListener('touchstart', () => { touching = true; }, { passive: true });
addEventListener('touchend', () => { touching = false; snapMoveT = performance.now(); }, { passive: true });
addEventListener('touchcancel', () => { touching = false; }, { passive: true });
// keyboard scrolling is left alone: arrows, Page and Space keys pause the snap
addEventListener('keydown', (e) => { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End', 'Tab'].includes(e.key)) snapBusyUntil = performance.now() + 1500; });
function snapTo(pt, now) {
  if (nav.busy || override != null || touching || now < snapBusyUntil || root.classList.contains('menu-open')) return;
  snapBusyUntil = now + 900; pt = Math.min(pt, document.documentElement.scrollHeight - innerHeight);
  // reduced motion: the page settles at once, with no animated scroll
  if (reduced) { scrollTo({ top: pt, behavior: 'instant' }); scrollNow = pt; return; }
  if (lenis) lenis.scrollTo(pt, { duration: 0.8, easing: (t) => 1 - Math.pow(1 - t, 3) }); else scrollTo({ top: pt, behavior: 'smooth' });
}
let snapOrigin = 0, lastWheelT = 0;
addEventListener('wheel', () => { lastWheelT = performance.now(); }, { passive: true });
function softSnap(y, vh, now) {
  if (nav.busy) { snapPrevY = snapOrigin = y; snapMoveT = now; return; } // a chapter link is being followed: nothing to finish
  if (Math.abs(y - snapPrevY) > 0.5) { snapPrevY = y; snapMoveT = now; return; }
  if (now - snapMoveT < (reduced ? 240 : 150) || (reduced && now - lastWheelT < 240) || !snapPts.length || y === snapOrigin) return; // reduced motion: the jump waits until the wheel has really stopped
  // direction of the whole gesture (from the last resting place), not of its last pixel
  const travel = y - snapOrigin, dir = Math.sign(travel); snapOrigin = y;
  if (Math.abs(travel) < 30) return;
  // only ever finishes the move you were making: a stop just short of a chapter start is carried onto it,
  // a single wheel notch or key press away from one is never undone
  const reach = vh * (bp === 'm' ? 0.2 : 0.46), max = document.documentElement.scrollHeight - vh;
  let best = null, bd = reach;
  for (const [pt] of snapPts) { const q = Math.min(pt, max), d = (q - y) * dir; if (d > 2 && d < bd) { bd = d; best = q; } }
  // after a band: forward goes on to the next chapter, backward returns to the last full screen of the band
  if (best == null && bp !== 'm') for (const r of bandRuns) { const end = r[1] - vh, nxt = snapPts.find(([pt]) => Math.abs(pt - r[1]) < 2); if (nxt && y > end + 2 && y < r[1] - 2) best = dir > 0 ? Math.min(r[1], max) : end; }
  // a real flick that ran a little past a chapter start is eased back onto it
  if (best == null && !reduced && Math.abs(travel) > vh * 0.3) for (const [pt] of snapPts) { const q = Math.min(pt, max), over = (y - q) * dir; if (over > 2 && over < vh * 0.18) best = q; }
  if (best != null) snapTo(best, now);
}
if (!reduced) { lenis = new Lenis({ lerp: 0.12, wheelMultiplier: 1 }); lenis.on('scroll', (e) => { scrollNow = e.scroll; }); }
addEventListener('scroll', () => { if (!lenis) scrollNow = scrollY; }, { passive: true });
// A reload (or Back from another page) restores the scroll position, often before this module runs, so no
// scroll event ever reports it. Read it directly, or the page would think it is at the top: hero sculpture
// on screen, chapter copy faded out.
scrollNow = scrollY;
const resync = () => { if (nav.busy) return; if (lenis) lenis.resize(); if (Math.abs(scrollY - scrollNow) > 1) { scrollNow = scrollY; step.init = false; } frame(true); };
addEventListener('pageshow', resync); addEventListener('load', () => requestAnimationFrame(resync));
// ---- chapter links (the story rail, #contact, Back and Forward). The page travels to the exact start of the chapter:
// snapping is suspended on the way, the address gets the chapter hash, and Back returns to the chapter before.
const nav = { busy: false, id: 0, timer: 0 };
const chapterTop = (el) => { const i = sections.indexOf(el); return Math.max(0, Math.min(i <= 0 ? 0 : el.offsetTop, document.documentElement.scrollHeight - innerHeight)); };
function navDone(id, el, focus) {
  if (id !== nav.id) return; clearTimeout(nav.timer);
  // land exactly, whatever the animation or a late layout change left over
  const y = chapterTop(el); if (Math.abs((lenis ? scrollNow : scrollY) - y) > 1) { if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo({ top: y, behavior: 'instant' }); scrollNow = y; }
  nav.busy = false; snapPrevY = snapOrigin = y; snapMoveT = performance.now(); snapBusyUntil = performance.now() + 400;
  if (focus) { const h = el.querySelector('h1, h2'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } }
}
function navTo(el, { instant = false, focus = true } = {}) {
  const id = ++nav.id, y = chapterTop(el); clearTimeout(nav.timer); nav.busy = true;
  if (reduced || instant || !lenis) { if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo({ top: y, behavior: 'instant' }); scrollNow = y; requestAnimationFrame(() => navDone(id, el, focus)); return; }
  const far = Math.abs(y - scrollNow) / innerHeight, dur = Math.min(2.2, Math.max(0.9, 0.7 + far * 0.35));
  lenis.scrollTo(y, { duration: dur, easing: (t) => 1 - Math.pow(1 - t, 4), force: true, onComplete: () => navDone(id, el, focus) });
  nav.timer = setTimeout(() => navDone(id, el, focus), dur * 1000 + 400); // the visitor can take over, or the tab can sleep: never stay busy
}
// the visitor scrolls during a programmatic move: they take over, and the move is dropped
const navCancel = () => { if (!nav.busy || reduced) return; nav.id++; clearTimeout(nav.timer); nav.busy = false; snapBusyUntil = performance.now() + 600; };
addEventListener('wheel', navCancel, { passive: true }); addEventListener('touchstart', navCancel, { passive: true });
addEventListener('keydown', (e) => { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(e.key)) navCancel(); });
const hashTarget = () => { const id = decodeURIComponent(location.hash.slice(1)); const el = id && document.getElementById(id); return el && sections.includes(el) ? el : null; };
document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const hash = a.getAttribute('href'), el = document.querySelector(hash); if (!el) return; e.preventDefault();
  if (!sections.includes(el)) { el.scrollIntoView(); const h = el.querySelector('h1, h2'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } return; } // skip link
  if (location.hash !== hash) { try { history.pushState({ ib: 'chapter' }, '', hash); } catch (err) {} }
  navTo(el);
}));
addEventListener('popstate', () => { if (location.pathname !== startPath) return; navTo(hashTarget() || sections[0], { focus: false }); });
addEventListener('hashchange', () => { const el = hashTarget(); if (el && !nav.busy && Math.abs(scrollY - chapterTop(el)) > 2) navTo(el, { focus: false }); });
const startPath = location.pathname; let landed = false;
addEventListener('wheel', () => { landed = true; }, { passive: true, once: true }); addEventListener('touchstart', () => { landed = true; }, { passive: true, once: true }); addEventListener('keydown', () => { landed = true; }, { once: true });
// a page opened on a chapter address starts on that chapter, exactly at its top
// (a reload or a return from another page keeps the position the browser restores)
const freshVisit = (() => { try { return (performance.getEntriesByType('navigation')[0]?.type || 'navigate') === 'navigate'; } catch (e) { return true; } })();
function landOnHash() { const el = freshVisit && hashTarget(); if (el) navTo(el, { instant: true, focus: false }); }

// ---- the mobile menu sheet covers the page: the page behind it does not scroll (Lenis listens to the wheel itself)
new MutationObserver(() => { const open = root.classList.contains('menu-open'); if (lenis) { if (open) lenis.stop(); else lenis.start(); } }).observe(root, { attributes: true, attributeFilter: ['class'] });
addEventListener('wheel', (e) => { if (root.classList.contains('menu-open') && !e.target.closest?.('.menu-sheet')) e.preventDefault(); }, { passive: false });
addEventListener('touchmove', (e) => { if (root.classList.contains('menu-open') && !e.target.closest?.('.menu-sheet')) e.preventDefault(); }, { passive: false });

// ------------------------------------------------------------------ first-visit hint (hidden after the first interaction or 7 s)
const hint = document.getElementById('stage-hint');
const hideHint = () => hint?.classList.add('gone');
if (hint) { const showHint = (n) => { if (root.classList.contains('consent-open')) { if (n > 0) setTimeout(() => showHint(n), 1000); return; } if (root.classList.contains('stage-ready')) { if (innerWidth < 768) { const c = document.querySelector('.hero .cta-row'); if (c) { hint.style.top = Math.round(c.getBoundingClientRect().top - 42) + 'px'; hint.style.bottom = 'auto'; } } hint.classList.add('on'); } else if (n > 0 && !root.classList.contains('no-webgl')) setTimeout(() => showHint(n - 1), 1000); }; setTimeout(() => showHint(6), 3600); setTimeout(hideHint, 10600); ['pointerdown', 'keydown'].forEach((ev) => stageEl.addEventListener(ev, hideHint, { once: true })); addEventListener('scroll', hideHint, { once: true, passive: true }); }

// ------------------------------------------------------------------ interaction
let dragging = false, lastX = 0, downX = 0;
stageEl.addEventListener('pointerdown', (e) => { dragging = true; lastX = downX = e.clientX; stageEl.setPointerCapture(e.pointerId); stageEl.classList.add('dragging'); if (stage) stage.dragging = true; });
stageEl.addEventListener('pointermove', (e) => {
  if (stage && e.pointerType === 'mouse') stage.setPointer(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5);
  if (dragging && stage) { const dx = e.clientX - lastX; lastX = e.clientX; stage.userYaw += dx * 0.0085; stage.yawVel = dx * 0.5; }
  else if (stage && e.pointerType === 'mouse' && Math.abs(chapter - 2) < 0.5) setHover(stage.pick(e.clientX, e.clientY));
  else if (stage && e.pointerType === 'mouse' && Math.abs(chapter - 3) < 0.5) setProdHover(stage.pickProduct(e.clientX, e.clientY));
});
const endDrag = (e) => { if (!dragging) return; dragging = false; stageEl.classList.remove('dragging'); if (stage) stage.dragging = false;
  if (Math.abs(e.clientX - downX) < 4 && stage && Math.abs(chapter - 2) < 0.5) { const c = stage.pick(e.clientX, e.clientY); setFocus(c && c === focusCat ? null : c); }
  if (Math.abs(e.clientX - downX) < 4 && stage && Math.abs(chapter - 3) < 0.5) { const c = stage.pickProduct(e.clientX, e.clientY); setProdFocus(c && c === prodFocus ? null : c); } };
stageEl.addEventListener('pointerup', endDrag); stageEl.addEventListener('pointercancel', endDrag);
stageEl.addEventListener('pointerleave', () => { if (stage) { stage.setPointer(0, 0); setHover(null); setProdHover(null); } });
// keyboard focus only: after a click on the stage, arrows and Space keep scrolling the page
let lastInputKeyboard = false, stageKeys = false;
addEventListener('keydown', (e) => { if (e.key === 'Tab') lastInputKeyboard = true; }, true);
addEventListener('pointerdown', () => { lastInputKeyboard = false; }, true);
stageEl.addEventListener('mousedown', (e) => e.preventDefault()); // a click does not move focus to the stage
stageEl.addEventListener('pointerdown', () => { stageKeys = false; if (document.activeElement === stageEl) stageEl.blur(); });
stageEl.addEventListener('focus', () => { stageKeys = lastInputKeyboard; });
stageEl.addEventListener('blur', () => { stageKeys = false; });
stageEl.addEventListener('keydown', (e) => {
  if (!stage || !stageKeys) return;
  if (e.key === 'ArrowLeft') { stage.nudgeYaw(-2.4); e.preventDefault(); } else if (e.key === 'ArrowRight') { stage.nudgeYaw(2.4); e.preventDefault(); }
  else if (e.key === 'ArrowUp') { stage.userTilt = Math.max(-0.6, stage.userTilt - 0.12); e.preventDefault(); } else if (e.key === 'ArrowDown') { stage.userTilt = Math.min(0.6, stage.userTilt + 0.12); e.preventDefault(); }
  else if ((e.key === ' ' || e.key === 'Enter') && Math.abs(chapter - 3) < 0.5) { toggleExplode(); e.preventDefault(); }
  else if (e.key === ' ' || e.key === 'Enter') { gsap.to(stage, { openBias: stage.openBias > 0.3 ? 0 : 0.6, duration: 1.2, ease: 'power3.inOut' }); e.preventDefault(); }
});

// ------------------------------------------------------------------ Living Blueprint annotations
let hoverCat = null, focusCat = null; const listButtons = new Map(); const callouts = new Map();
function setHover(c) { hoverCat = c; if (stage) stage.hover = c; stageEl.style.cursor = c ? 'pointer' : ''; }
const partLive = document.getElementById('part-live');
function setFocus(c) { focusCat = c; const P = PARTS.find((x) => x.id === c); if (partLive) partLive.textContent = P ? `${P.code} ${t(P.t)} ${t('selected')}` : ''; if (stage) stage.focus = c; for (const [id, b] of listButtons) b.setAttribute('aria-pressed', String(id === c)); }
// while the System chapter rests, scrolling steps through the parts so the hold is never still
let autoCat = null, autoParts = null;
function setAuto(c) { if (c === autoCat) return; autoCat = c; if (stage) stage.auto = c; for (const [id, b] of listButtons) b.classList.toggle('auto', id === c); }
function buildParts() {
  if (listButtons.size) return;
  // the buttons are in the HTML (readable without JavaScript, translated at build time); this wires them up
  PARTS.forEach((p) => {
    const b = partsList.querySelector(`button[data-part="${p.id}"]`); if (!b) return;
    b.addEventListener('mouseenter', () => setHover(p.id)); b.addEventListener('mouseleave', () => setHover(null));
    b.addEventListener('focus', () => setHover(p.id)); b.addEventListener('blur', () => setHover(null));
    b.addEventListener('click', () => setFocus(focusCat === p.id ? null : p.id));
    listButtons.set(p.id, b);
  });
}
// ------------------------------------------------------------------ product chapter: parts list, focus, explode
let prodHover = null, prodFocus = null, explodeBias = 0;
const prodButtons = [...document.querySelectorAll('#prod-list button')], explodeBtn = document.getElementById('prod-explode');
const PROD_DETAIL = {
  interface: 'Interfaces people enjoy using: web and mobile apps, dashboards and customer portals, built on a design system.',
  dataflow: 'Integrations that move data reliably between your tools, with logging, alerts and retries.',
  workflow: 'AI steps inside your processes: sorting, extraction and copilots, with a person approving what matters.',
};
const PROD_NAMES = { interface: ['P.01', 'Interface'], dataflow: ['P.02', 'Data flow'], workflow: ['P.03', 'AI workflow'] };
function prodSync() {
  const hot = prodHover || prodFocus; if (stage?.product) stage.product.setFocus(hot);
  const det = document.getElementById('prod-detail'); if (det) { const txt = hot ? t(PROD_DETAIL[hot]) : ''; if (det.textContent !== txt) det.textContent = txt; det.classList.toggle('on', !!hot); }
  prodButtons.forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset.part === prodFocus)); b.classList.toggle('hot', b.dataset.part === hot); });
  stageEl.style.cursor = prodHover ? 'pointer' : stageEl.style.cursor;
}
function setProdHover(c) { if (c === prodHover) return; prodHover = c; if (!c && Math.abs(chapter - 2) >= 0.5) stageEl.style.cursor = ''; prodSync(); }
function setProdFocus(c) { prodFocus = c; const n = PROD_NAMES[c]; if (partLive) partLive.textContent = n ? `${n[0]} ${t(n[1])} ${t('selected')}. ${t(PROD_DETAIL[c])}` : ''; prodSync(); } // announced on a click only: hover and focus stay quiet
prodButtons.forEach((b) => {
  b.addEventListener('mouseenter', () => setProdHover(b.dataset.part)); b.addEventListener('mouseleave', () => setProdHover(null));
  b.addEventListener('focus', () => setProdHover(b.dataset.part)); b.addEventListener('blur', () => setProdHover(null));
  b.addEventListener('click', () => setProdFocus(prodFocus === b.dataset.part ? null : b.dataset.part));
});
function toggleExplode() {
  explodeBias = explodeBias > 0.5 ? 0 : 1; explodeBtn?.setAttribute('aria-pressed', String(explodeBias > 0.5));
  if (explodeBtn) explodeBtn.lastChild.textContent = ' ' + t(explodeBias > 0.5 ? 'Assemble the view' : 'Explode the view');
}
explodeBtn?.addEventListener('click', toggleExplode);
const prodSec = document.getElementById('product');
const sysCopy = document.querySelector('#system .copy');
// build: starts as the Product copy enters and is complete when the chapter lands (its top edge, where the story
// rail, links and the snap put it). It used to finish a third of the way into the pin, so a visitor arriving by
// link saw a half-built product with no callouts. The explode still owns the pin after 35%.
// the pin length is read from the pinned area only (.pin), never from the section, which also holds the offers band
const prodPin = prodSec.querySelector('.pin') || prodSec;
const pinLen = () => Math.max(1, prodPin.offsetHeight - innerHeight);
function productBuild(y) { if (bp === 'm') return 1; const top = prodSec.offsetTop, a = top - innerHeight * 0.7, b = top; return Math.max(0, Math.min(1, (y - a) / Math.max(1, b - a))); }
function productProgress(y) { const top = prodSec.offsetTop; return Math.max(0, Math.min(1, (y - top) / pinLen())); }

function callout(key, html) { let el = callouts.get(key); if (!el) { el = document.createElement('div'); el.className = 'callout'; el.innerHTML = html; annoLayer.appendChild(el); callouts.set(key, el); } return el; }
let heroOut = -1, prodBuilt = 1, frameY = 0, wasCovered = false, sheetN = 1, stageO = 1; const copyIn = [];
function clearBlueprint() { svg.innerHTML = ''; for (const el of callouts.values()) el.classList.remove('on'); }
function drawBlueprint(c) {
  if (!stage || !stage.ready || stage.lost) return;
  const visSys = Math.max(0, 1 - Math.abs(c - 2) / 0.25) * Math.max(0, Math.min(1, ((prodSec.offsetTop - frameY) / innerHeight - 0.5) / 0.1)), visProd = (c < 3 ? Math.max(0, (c - 2.88) / 0.12) : Math.max(0, 1 - (c - 3) / 0.4)) * Math.max(0, Math.min(1, (prodBuilt - 0.8) / 0.2)), wide = bp === 'd' || bp === 'l';
  const light = root.dataset.theme === 'light'; const ink = light ? 'rgba(16,17,20,.6)' : 'rgba(243,241,235,.6)', acc = light ? '#c23a17' : '#ff5c35';
  let html = ''; const used = new Set();
  const place = (key, label, scr, vis, dir) => {
    const el = callout(key, label); used.add(key);
    if (!wide) { el.classList.remove('on'); return; }
    const w = el.offsetWidth || 120; let L = dir.L || 70;
    // keep every label inside the viewport: shorten the leader, and flip side if it still does not fit
    if (dir.x < 0 && scr.x - L - 8 - w < labelMinX) { L = scr.x - 8 - w - labelMinX; if (L < 16) { dir = { ...dir, x: 1 }; L = dir.L ? 70 : L; } }
    if (dir.x > 0 && scr.x + L + 8 + w > innerWidth - 12) { L = innerWidth - 12 - w - 8 - scr.x; if (L < 16) { dir = { ...dir, x: -1 }; L = 70; } }
    L = Math.max(16, L);
    const dx = dir.x * L, dy = dir.y * 42; const lx = scr.x + dx + (dir.x < 0 ? -8 : 8), ly = scr.y + dy; el.style.transform = `translate(${Math.round(dir.x < 0 ? lx - w : lx)}px, ${Math.round(ly - (el.offsetHeight || 14) / 2)}px)`; el.classList.toggle('on', vis > 0.35 && !bandAt(frameY + ly));
    if (vis > 0.01) { const ph = prodHover || prodFocus; const hc = focusCat || hoverCat || autoCat; const hi = (!!hc && key.endsWith(hc)) || (!!ph && key === 'prod-' + ph); html += `<polyline points="${scr.x},${scr.y} ${scr.x + dx * 0.55},${scr.y + dy} ${scr.x + dx},${scr.y + dy}" fill="none" stroke="${hi ? acc : ink}" stroke-width="${hi ? 1.5 : 1}" opacity="${vis}"/><circle cx="${scr.x}" cy="${scr.y}" r="${hi ? 4 : 2.5}" fill="${acc}" opacity="${vis}"/>`; }
  };
  if (visSys > 0.01) {
    const { cx, cy, r } = stage.screenRadius();
    const items = PARTS.map((p) => ({ p, a: stage.anchor(p.id) })).filter((o) => o.a);
    // all System callouts sit in the free column opposite the copy, stacked without overlap
    const sideOf = () => (bp === 'd' || bp === 'l' ? -1 : 1);
    for (const side of [-1, 1]) {
      const list = items.filter(() => sideOf() === side).sort((u, v) => u.a.screen.y - v.a.screen.y);
      let lastY = -1e9;
      list.forEach((o) => { let ly = o.a.screen.y; if (ly < lastY + 26) ly = lastY + 26; lastY = ly;
        const reach = Math.max(70, o.a.screen.x - (cx - r * 1.25)); // leader reaches past the silhouette
        place('sys-' + o.p.id, `<i>${o.p.code}</i> ${t(o.p.t)}`, o.a.screen, visSys, { x: side, y: (ly - o.a.screen.y) / 42, L: reach }); });
    }
    if (!wide) { const f = focusCat || hoverCat; const a = f && stage.anchor(f); if (a) html += `<circle cx="${a.screen.x}" cy="${a.screen.y}" r="7" fill="none" stroke="${acc}" stroke-width="1.5"/><circle cx="${a.screen.x}" cy="${a.screen.y}" r="2.5" fill="${acc}"/>`; }
  }
  if (visProd > 0.01) for (const a of stage.productAnchors()) place('prod-' + a.id, a.code ? `<i>${a.code}</i> ${t(a.t)}` : t(a.t), a.screen, visProd, { x: a.id === 'workflow' || a.id === 'product' ? 1 : -1, y: a.id === 'dataflow' ? 0.5 : -0.5 });
  for (const [k, el] of callouts) if (!used.has(k)) el.classList.remove('on');
  svg.innerHTML = html;
}

// ------------------------------------------------------------------ contrast guarantee (veil copy the object overlaps)
const copies = [...document.querySelectorAll('.copy')];
function veil() {
  if (bp === 'm') { for (const el of copies) el.classList.remove('veil'); return; } // mobile: sculpture has its own band
  const { cx, cy, r } = stage.screenRadius(); const R = r * (1 + stage.cur.explode * 0.5);
  for (const el of copies) { const b = el.getBoundingClientRect(); if (b.bottom < 0 || b.top > innerHeight) { el.classList.remove('veil'); continue; }
    const nx = Math.max(b.left, Math.min(cx, b.right)), ny = Math.max(b.top, Math.min(cy, b.bottom)); el.classList.toggle('veil', Math.hypot(nx - cx, ny - cy) < R * 0.9); }
}

// ------------------------------------------------------------------ intro: the spark ignites and unfolds into the burst
let introTl = null; const BOOT_T = performance.now();
function startIntro() {
  const lines = document.querySelectorAll('.hero .line > span'), reveals = document.querySelectorAll('.hero .reveal');
  if (reduced) { stage.intro = 1; return; }
  const tl = gsap.timeline({ defaults: { ease: 'power4.out' } });
  tl.to(stage, { intro: 1, duration: 3.2, ease: 'power2.inOut' }, 0);
  // the copy is plain HTML and already readable: it only plays its entrance if the sculpture arrived quickly.
  // A slow model (or a slow phone) must never take away text the visitor has started reading.
  if (performance.now() - BOOT_T < 1400 && scrollY < 8) tl.from(lines, { yPercent: 110, duration: 1.3, stagger: 0.1 }, 0.9)
    .from(reveals, { opacity: 0, y: 14, duration: 1, stagger: 0.08, ease: 'power3.out', clearProps: 'opacity,transform' }, 1.5); // cleared after: the stylesheet owns them again (the hero-exit fade)
  introTl = tl; if (DEBUG) window.__intro = tl;
}

// ------------------------------------------------------------------ frame
function frame(force) {
  const y = lenis ? scrollNow : scrollY, vh = innerHeight; frameY = y;
  const now = performance.now();
  chapter = override != null ? (step.shown = step.to = override) : stepChapter(chapterAt(y), now, force === true);
  if (!reduced) softSnap(y, vh, now); // reduced motion: the page never moves by itself
  // bands: is one under the fixed rail, and does one cover the whole screen (then the stage is not drawn)
  let covered = false, underRail = false, underHead = false, bandPx = 0;
  for (const r of bandRuns) { if (y >= r[0] && y + vh <= r[1]) covered = true; if (r[0] < y + vh - 8 && r[1] > y + vh - 64) underRail = true; if (r[0] <= y + 4 && r[1] > y + 40) underHead = true; bandPx += Math.max(0, Math.min(r[1], y + vh) - Math.max(r[0], y)); }
  root.classList.toggle('over-band', underRail); root.classList.toggle('band-top', underHead);
  // the object leaves before a band has finished covering it: once bands fill 60% of the screen it fades, at 90% it is gone
  let so = Math.max(0, Math.min(1, 1 - (bandPx / vh - 0.6) / 0.3));
  // ...and sooner when the band is over the object itself: a band never shows a sliver of the model along its edge
  if (stage && stage.ready && bandPx > 0) {
    const c = stage.cur, m = Math.min(innerWidth, vh), prod = c.prod > 0.5;
    const cy = (0.5 - (prod ? c.py : c.y)) * vh, R = Math.max(40, prod ? c.ps * 0.3 * m * 1.25 : c.s * 0.3 * m * (1 + 0.35 * Math.min(1, c.explode)));
    let over = 0; for (const r of bandRuns) over += Math.max(0, Math.min(r[1] - y, cy + R) - Math.max(r[0] - y, cy - R));
    so = Math.min(so, Math.max(0, Math.min(1, 1 - (over / (2 * R) - 0.2) / 0.3)));
  } if (Math.abs(so - stageO) > 0.004 || (so !== stageO && (so === 0 || so === 1))) { stageO = so; root.style.setProperty('--stage-o', so.toFixed(3)); }
  if (so === 0) covered = true;
  if (rulerMark) rulerMark.style.transform = `translateY(${(Math.max(0, Math.min(1, y / maxScroll)) * rulerLen).toFixed(1)}px)`;
  const sn = Math.min(sections.length, Math.round(chapter) + 1); if (sheetTag && sn !== sheetN) { sheetN = sn; sheetTag.dataset.n = '0' + sn; }
  header.classList.toggle('scrolled', y > 8);
  const cur = Math.round(Math.min(4, chapter));
  railLinks.forEach((a) => { const n = +a.dataset.ch; a.style.setProperty('--p', Math.max(0, Math.min(1, chapter - n + 1)).toFixed(3)); n === cur && cur > 0 ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current'); });
  const railOff = chapter > 4.6; if (railOff !== root.classList.contains('rail-hidden')) { root.classList.toggle('rail-hidden', railOff); if (railEl) railEl.inert = railOff; } // hidden = not focusable
  root.style.setProperty('--gizmo-o', Math.max(0, 1 - chapter * 2).toFixed(2));
  { const ho = bp === 'm' ? 0 : Math.max(0, Math.min(1, y / (vh * 0.12))); if (ho !== heroOut) { heroOut = ho; root.style.setProperty('--hero-out', ho.toFixed(3)); } }
  // (phones scroll freely, so everything is simply there)
  for (let i = 1; i < sections.length; i++) { const d = (sections[i].offsetTop - y) / vh, o = bp === 'm' ? 1 : Math.max(0, Math.min(1, (0.5 - d) / 0.12)); if (o !== copyIn[i]) { copyIn[i] = o; sections[i].style.setProperty('--in', o.toFixed(3)); } }
  if (sysCopy) { const f = Math.max(0, Math.min(1, (chapter - 2.45) / 0.35)); sysCopy.style.opacity = ((1 - f) * (copyIn[2] ?? 1)).toFixed(3); sysCopy.style.visibility = f > 0.99 ? 'hidden' : ''; }
  if (stage?.product) {
    const pr = productProgress(y), sc = bp === 'm' ? 0 : Math.max(0, Math.min(1, (pr - 0.35) / 0.45));
    stage.product.setExplode(Math.max(explodeBias, sc * sc * (3 - 2 * sc)));
    prodBuilt = override != null ? 1 : productBuild(y); stage.prodBuild = prodBuilt; stage.prodTurn = bp === 'm' ? 0 : (pr - 0.5) * 0.5;
  }
  // scroll keeps turning the sculpture through a hold, and unwinds as the next move takes over
  if (stage) stage.scrollTurn = override != null ? 0 : scrollTurn();
  const hp = Math.min(1, seg.t / Math.max(0.001, seg.h)), inSys = override == null && seg.i === 2 && seg.e === 0 && stage && stage.ready;
  if (inSys && !autoParts) autoParts = PARTS.filter((p) => stage.anchor(p.id)); // only parts that have a callout on the object
  setAuto(inSys && autoParts.length && !focusCat && !hoverCat && hp > 0.04 && hp < 0.98 ? autoParts[Math.min(autoParts.length - 1, Math.floor(hp * autoParts.length))].id : null);
  if (stage && stage.ready && !stage.lost) {
    // phones: the hero's object sits in a band between the lede and the CTAs. The canvas is fixed and the copy
    // scrolls, so during the hero the object moves up with the page; otherwise the CTAs slide across it.
    let dynNow = dyn;
    if (bp === 'm' && dyn && seg.i === 0) { dynNow = Object.assign(dyn.slice(), { product: dyn.product }); dynNow[0] = { ...dyn[0], y: dyn[0].y + Math.min(0.35, y / vh) }; }
    stage.setChapter(Math.min(5, chapter), bp, dynNow); if (force === true) stage.snap();
    if (root.classList.contains('menu-open')) covered = true; // the menu sheet covers the stage
    if (covered && force !== true) { if (!wasCovered) { wasCovered = true; svg.innerHTML = ''; for (const el of callouts.values()) el.classList.remove('on'); } } // a band hides the whole stage: skip the draw
    else {
      if (wasCovered) { wasCovered = false; stage.snap(); lastSig = ''; }
      // render on demand: draw only when the scroll, the pointer, a selection or a running move changed something.
      // With idle motion on, stage.active stays true and every frame is drawn as before.
      const sig = `${y.toFixed(1)}|${chapter.toFixed(4)}|${stage.hover}|${stage.focus}|${stage.auto}|${prodHover || prodFocus}|${explodeBias}|${root.dataset.theme}|${stage.w}x${stage.h}|${stage.dpr}|${prodBuilt.toFixed(3)}|${stage.userYaw.toFixed(4)}|${stage.userTilt}|${stage.pointer.x.toFixed(3)},${stage.pointer.y.toFixed(3)}|${stage.scrollTurn.toFixed(4)}|${stage.prodTurn.toFixed(4)}|${stage.openBias}|${stage.intro}`;
      if (force === true || stage.active || sig !== lastSig) { lastSig = sig; stage.render(); drawBlueprint(chapter); veil(); }
    }
  }
}
let lastSig = '';
// frame-time guard: when drawn frames average more than 40 ms over about 1.5 s, the stage drops one quality step.
// It never climbs back during the session (burst-stage.js keeps the tier in sessionStorage).
const guard = { prev: 0, sum: 0, n: 0, was: false, skipUntil: 0 };
function watchFrames(t, rendered) {
  if (!rendered || document.hidden || !root.classList.contains('stage-live') || t < guard.skipUntil) { guard.sum = guard.n = 0; guard.was = false; guard.prev = t; return; }
  if (guard.was) { const d = t - guard.prev; if (d < 1500) { guard.sum += d; guard.n++; } }
  guard.was = true; guard.prev = t;
  if (guard.sum >= 1500 && guard.n >= 3) {
    const avg = guard.sum / guard.n; guard.sum = guard.n = 0;
    if (avg > 40 && stage.stepDown()) { guard.skipUntil = t + 800; guard.was = false; lastSig = ''; } // the step itself recompiles shaders: do not count that hitch
  }
}
let loopErrs = 0;
function loop(t) { requestAnimationFrame(loop); try { if (lenis) lenis.raf(t); const n = stage ? stage.renderCount : 0; frame(); if (stage && stage.ready) watchFrames(t, stage.renderCount !== n); } catch (e) { if (loopErrs++ < 3) console.error(e); } } // one bad frame must not stop the page
measure(); addEventListener('resize', measure);
if ('ResizeObserver' in window) new ResizeObserver(measure).observe(document.getElementById('main')); // band heights change with fonts and wrapping
let stageFit = null;
function attachFit() { if (!stage || stageFit) return; const cv = document.getElementById('stage-canvas'); stageFit = () => { stage.resize(cv.clientWidth, cv.clientHeight); measure(); }; new ResizeObserver(stageFit).observe(cv); stageFit(); }
attachFit();
buildParts(); // the System list exists even when 3D is unavailable
// offer timelines count up once as they come into view (the figures are the page's own; reduced motion shows them as written)
if (!reduced && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return; io.unobserve(e.target);
    const el = e.target, final = el.textContent, parts = final.split(/(\d+)/), t0 = performance.now(), dur = 900;
    el.style.minWidth = el.offsetWidth + 'px'; el.style.display = 'inline-block';
    const tick = (now) => { const p = Math.min(1, (now - t0) / dur), k = 1 - Math.pow(1 - p, 3);
      el.textContent = p >= 1 ? final : parts.map((x) => (/^\d+$/.test(x) ? String(Math.round(+x * k)) : x)).join('');
      if (p < 1) requestAnimationFrame(tick); else el.style.minWidth = ''; };
    requestAnimationFrame(tick);
  }), { rootMargin: '0px 0px -12% 0px' });
  document.querySelectorAll('.offer .tl b').forEach((el) => io.observe(el));
}
requestAnimationFrame(loop); landOnHash(); document.fonts?.ready.then(() => { measure(); if (!landed) landOnHash(); });
addEventListener('load', () => { if (!landed) { landOnHash(); setTimeout(() => { if (!landed) landOnHash(); }, 300); } }); // after the browser's own jump to the anchor
// a deploy can remove the chunk an open tab is about to load: reload once to pick up the new build
// (at most once every 5 minutes, so a later deploy can reload again, and a chunk that stays missing cannot loop)
addEventListener('vite:preloadError', () => { try { if (Date.now() - (+sessionStorage.getItem('ib-reloaded') || 0) < 300000) return; sessionStorage.setItem('ib-reloaded', String(Date.now())); } catch (e) { return; } location.reload(); });

// ------------------------------------------------------------------ hooks for automated capture
const lab = {
  get ready() { return !!(stage && stage.ready); },
  stage: () => stage,
  goto(c) {
    const i = Math.floor(c), f = c - i, s = sections[Math.min(i, sections.length - 1)]; let y;
    if (f === 0) y = i === 0 ? 0 : s.offsetTop + Math.max(0, stageH(s) - innerHeight) * 0.35; // lands on the chapter copy, not in its band
    else { const a = anchors[i], b = anchors[Math.min(i + 1, anchors.length - 1)], h = holds[i] || 0; y = a + (b - a) * (h + f * (0.94 - h)); }
    y = Math.min(y, document.documentElement.scrollHeight - innerHeight);
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo(0, y);
    scrollNow = y; override = c; frame(true); return y;
  },
  release() { override = null; },
  to(y) { override = null; y = Math.max(0, Math.min(y, document.documentElement.scrollHeight - innerHeight)); if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo(0, y); scrollNow = y; frame(true); return y; },
  layout: () => ({ anchors, holds, bandRuns, bp, seg: { ...seg }, chapter, snapPts, step: { ...step } }),
  prodAt(pr, focus) { const y = prodSec.offsetTop + pr * pinLen(); if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo(0, y); scrollNow = y; override = 3; if (focus !== undefined) setProdFocus(focus); for (let i = 0; i < (window.__prodSteps ?? 24); i++) { if (stage) stage.render(); } frame(true); return y; },
  introAt(p) { if (introTl) introTl.pause().progress(p); override = 0; frame(true); },
  finishIntro() { if (introTl) introTl.progress(1); if (stage) stage.intro = 1; },
  setTheme(t) { root.dataset.theme = t; syncTheme(); if (stage) stage.toneCur = t === 'light' ? 1 : 0; frame(true); },
  stats() { const r = stage?.renderer.info.render; return { calls: r?.calls, triangles: r?.triangles, dpr: stage?.dpr, lowPowerSteps: stage?.lowPowerSteps, tier: stage?.tier, gpu: stage?.gpu, renders: stage?.renderCount, active: stage?.active }; },
};
if (DEBUG) window.__lab = lab;
