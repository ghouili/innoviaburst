import { t } from './i18n.js';
// Shared page chrome: theme toggle (circular view-transition reveal), mobile menu sheet, header state.
// The home page passes its own theme handler so the 3D stage can follow the change.
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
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
    menuBtn.addEventListener('click', () => setOpen(sheet.hidden));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !sheet.hidden) setOpen(false); });
    sheet.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
    addEventListener('resize', () => { if (innerWidth >= 1024 && !sheet.hidden) setOpen(false); });
  }

  document.querySelector('.lang')?.addEventListener('click', (e) => { try { document.cookie = `locale=${e.currentTarget.getAttribute('hreflang')}; path=/; max-age=31536000; samesite=lax`; } catch (err) {} if (location.hash) { e.preventDefault(); location.href = e.currentTarget.getAttribute('href') + location.hash; } });

  const header = document.querySelector('.site-header');
  const onScroll = () => header && header.classList.toggle('scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // reveal-on-scroll for page sections (under reduced motion it stays, as a short fade with no movement)
  const items = document.querySelectorAll('[data-reveal]');
  if (!('IntersectionObserver' in window)) items.forEach((el) => el.classList.add('in'));
  else {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    items.forEach((el) => io.observe(el));
  }
}
