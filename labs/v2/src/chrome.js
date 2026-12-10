import { t } from './i18n.js';
import './shared.css';
// tells the inline head script that the page script is running, so html.js (reveal animations) can stay
window.__ibBoot = 1;
import { initConsent } from './consent.js';
import { captureAttribution } from './attribution.js';
import { startMetrics } from './metrics.js';
// Shared page chrome: theme toggle (circular view-transition reveal), mobile menu sheet, header state.
// The home page passes its own theme handler so the 3D stage can follow the change.
const root = document.documentElement;
// One motion preference for every page: the OS setting, ?reduced (QA), or the visitor's own "Pause motion"
// choice (footer), which persists. Paused stops ambient motion (idle sway, pulses, shader time); scrolling and
// the visitor's own interactions still work.
const MOTION_KEY = 'ib-motion';
export const osReduced = matchMedia('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(location.search).has('reduced');
try { if (localStorage.getItem(MOTION_KEY) === 'paused') document.documentElement.dataset.motion = 'paused'; } catch (e) {}
export const motionPaused = () => document.documentElement.dataset.motion === 'paused';
const reduced = osReduced;
const listeners = new Set();

export const onThemeChange = (fn) => listeners.add(fn);

function syncThemeUI() {
  const light = root.dataset.theme === 'light';
  const btn = document.querySelector('.theme-toggle');
  if (btn) { btn.setAttribute('aria-pressed', String(light)); btn.setAttribute('aria-label', t(light ? 'Switch to dark theme' : 'Switch to light theme')); }
  const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = light ? '#f3f1eb' : '#101114';
}

export function setTheme(next, origin) {
  const apply = () => { root.dataset.theme = next; try { localStorage.setItem('ib-theme', next); } catch (e) {} syncThemeUI(); listeners.forEach((fn) => fn(next)); };
  if (document.startViewTransition && !reduced && origin) {
    const r = origin.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2;
    root.style.setProperty('--vt-x', x + 'px'); root.style.setProperty('--vt-y', y + 'px');
    root.style.setProperty('--vt-r', Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 'px');
    document.startViewTransition(apply);
  } else apply();
}

export function initChrome({ themeHandler } = {}) {
  captureAttribution();
  startMetrics(); // privacy-first page views and form starts (metrics.js)
  initConsent();
  const btn = document.querySelector('.theme-toggle');
  syncThemeUI();
  if (btn) btn.addEventListener('click', () => {
    const next = root.dataset.theme === 'light' ? 'dark' : 'light';
    if (themeHandler) themeHandler(next, btn); else setTheme(next, btn);
  });

  // mobile menu sheet: Escape and outside links close it, focus returns to the button
  const menuBtn = document.querySelector('.menu'), sheet = document.getElementById('menu-sheet');
  if (menuBtn && sheet) {
    const setOpen = (open) => {
      sheet.hidden = !open; menuBtn.setAttribute('aria-expanded', String(open)); menuBtn.setAttribute('aria-label', t(open ? 'Close menu' : 'Open menu'));
      root.classList.toggle('menu-open', open);
      if (open) sheet.querySelector('a')?.focus(); else menuBtn.focus({ preventScroll: true });
    };
    // while the sheet is open, Tab cycles through the menu button and the sheet only
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || sheet.hidden) return;
      const items = [menuBtn, ...sheet.querySelectorAll('a[href], button:not([disabled])')].filter((el) => el.offsetParent !== null);
      const i = items.indexOf(document.activeElement), last = items.length - 1;
      if (i === -1) { e.preventDefault(); items[e.shiftKey ? last : 0].focus(); }
      else if (e.shiftKey && i === 0) { e.preventDefault(); items[last].focus(); }
      else if (!e.shiftKey && i === last) { e.preventDefault(); items[0].focus(); }
    });
    menuBtn.addEventListener('click', () => setOpen(sheet.hidden));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !sheet.hidden) setOpen(false); });
    sheet.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
    addEventListener('resize', () => { if (innerWidth >= 1024 && !sheet.hidden) setOpen(false); });
  }

  // Services disclosure in the desktop nav: click or Enter/Space toggles, Escape closes and returns focus,
  // a click or focus move outside closes it
  const ddBtn = document.querySelector('.nav-dd-btn'), ddPanel = document.getElementById('nav-services');
  if (ddBtn && ddPanel) {
    const setDd = (open, refocus) => { ddPanel.hidden = !open; ddBtn.setAttribute('aria-expanded', String(open)); if (!open && refocus) ddBtn.focus({ preventScroll: true }); };
    ddBtn.addEventListener('click', () => setDd(ddPanel.hidden));
    ddBtn.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setDd(true); ddPanel.querySelector('a')?.focus(); } });
    ddPanel.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; e.preventDefault();
      const links = [...ddPanel.querySelectorAll('a')], i = links.indexOf(document.activeElement);
      links[(i + (e.key === 'ArrowDown' ? 1 : links.length - 1)) % links.length].focus();
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !ddPanel.hidden) setDd(false, ddBtn.parentElement.contains(document.activeElement)); });
    document.addEventListener('pointerdown', (e) => { if (!ddPanel.hidden && !ddBtn.parentElement.contains(e.target)) setDd(false); });
    ddBtn.parentElement.addEventListener('focusout', (e) => { if (!ddPanel.hidden && e.relatedTarget && !ddBtn.parentElement.contains(e.relatedTarget)) setDd(false); });
  }

  // Back from a page served by the React app can restore this document under another URL: reload so the two never mix
  const ownPath = location.pathname;
  addEventListener('popstate', () => { if (location.pathname !== ownPath) location.reload(); });

  document.querySelector('.lang')?.addEventListener('click', (e) => { try { document.cookie = `locale=${e.currentTarget.getAttribute('hreflang')}; path=/; max-age=31536000; samesite=lax`; } catch (err) {} if (location.hash) { e.preventDefault(); location.href = e.currentTarget.getAttribute('href') + location.hash; } });

  const header = document.querySelector('.site-header');
  const onScroll = () => header && header.classList.toggle('scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // Pause motion (WCAG 2.2.2): a real toggle button, state in aria-pressed, the same on every page
  const toggles = [...document.querySelectorAll('.motion-toggle')];
  const syncMotion = () => toggles.forEach((b) => b.setAttribute('aria-pressed', String(motionPaused())));
  toggles.forEach((b) => b.addEventListener('click', () => {
    const paused = !motionPaused();
    if (paused) root.dataset.motion = 'paused'; else delete root.dataset.motion;
    try { localStorage.setItem(MOTION_KEY, paused ? 'paused' : 'on'); } catch (e) {}
    syncMotion(); dispatchEvent(new CustomEvent('ib-motion', { detail: { paused } }));
  }));
  syncMotion();

  // reveal-on-scroll for page sections (under reduced motion it stays, as a short fade with no movement)
  const items = document.querySelectorAll('[data-reveal]');
  if (!('IntersectionObserver' in window)) items.forEach((el) => el.classList.add('in'));
  else {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    items.forEach((el) => io.observe(el));
  }
}
