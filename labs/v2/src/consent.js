import { t } from './i18n.js';
// Cookie consent for the studio pages. Same storage key, record format and three choices as the React
// service pages (src/components/CookieConsent.tsx), so a choice made on one family holds on the other.
// Deny by default: the Meta Pixel is requested only after marketing consent, never before.
const KEY = 'innoviaburst_cookie_consent', VERSION = '1.0';
// same build-time variable as the React app (src/lib/meta-pixel.ts). An empty value turns the pixel off.
// The standalone lab build never loads it.
const PIXEL_ID = typeof __IB_INTEGRATED__ !== 'undefined' && __IB_INTEGRATED__ ? (import.meta.env.VITE_META_PIXEL_ID ?? '722865524230512') : '';
let pixelIn = false;
export function loadMetaPixel() {
  if (pixelIn || !PIXEL_ID) return; pixelIn = true;
  if (!window.fbq) {
    const fbq = function (...args) { fbq.callMethod ? fbq.callMethod.apply(fbq, args) : fbq.queue.push(args); };
    fbq.push = fbq; fbq.loaded = true; fbq.version = '2.0'; fbq.queue = []; window.fbq = fbq; window._fbq = fbq;
    const s = document.createElement('script'); s.async = true; s.src = 'https://connect.facebook.net/en_US/fbevents.js';
    const first = document.getElementsByTagName('script')[0]; (first?.parentNode || document.head).insertBefore(s, first || null);
  }
  window.fbq('init', PIXEL_ID); window.fbq('track', 'PageView');
}
const read = () => { try { const r = JSON.parse(localStorage.getItem(KEY)); return r && r.preferences ? r : null; } catch (e) { try { localStorage.removeItem(KEY); } catch (err) {} return null; } };
function apply(p) { if (p.marketing) loadMetaPixel(); dispatchEvent(new CustomEvent('cookie_consent', { detail: p })); }

const GROUPS = [
  ['necessary', 'Essential cookies', 'Required for the website to function. These cannot be disabled.'],
  ['functional', 'Functional cookies', 'Remember your preferences (such as language) to improve your experience.'],
  ['analytics', 'Analytics cookies', 'No analytics tool is active on this site today. This choice applies if we add one.'],
  ['marketing', 'Marketing cookies', 'Meta Pixel, used to measure our advertising campaigns. Loaded only with your consent.'],
];
export function initConsent() {
  let el = null, prefs = { necessary: true, analytics: false, marketing: false, functional: false }, opener = null, detailed = false;
  const cookiesHref = document.querySelector('a[href*="/cookies"]')?.getAttribute('href') || '/cookies/';
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  function close(refocus) {
    if (!el) return; el.remove(); el = null; document.documentElement.classList.remove('consent-open');
    if (refocus && opener && document.contains(opener)) opener.focus({ preventScroll: true }); opener = null;
  }
  function save(p) {
    try { localStorage.setItem(KEY, JSON.stringify({ preferences: p, timestamp: new Date().toISOString(), version: VERSION })); } catch (e) {}
    prefs = p; apply(p); close(true);
  }
  function render(focus) {
    if (!el) {
      el = document.createElement('section'); el.className = 'consent'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'false');
      el.setAttribute('aria-labelledby', 'consent-title'); el.setAttribute('aria-describedby', 'consent-desc'); el.setAttribute('data-cookie-banner', ''); el.setAttribute('data-lenis-prevent', '');
      // right after the skip link, so a keyboard visitor meets it first
      const skip = document.querySelector('.skip'); if (skip) skip.after(el); else document.body.prepend(el);
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { e.stopPropagation(); close(true); return; }
        if (e.key !== 'Tab' || !detailed) return; // the preferences panel keeps Tab inside it until it is closed
        const items = [...el.querySelectorAll('a[href], button:not([disabled])')], i = items.indexOf(document.activeElement), last = items.length - 1;
        if (e.shiftKey && i <= 0) { e.preventDefault(); items[last].focus(); } else if (!e.shiftKey && i === last) { e.preventDefault(); items[0].focus(); }
      });
      el.addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return; const a = b.dataset.act;
        if (a === 'accept') save({ necessary: true, analytics: true, marketing: true, functional: true });
        else if (a === 'reject') save({ necessary: true, analytics: false, marketing: false, functional: false });
        else if (a === 'manage') { detailed = true; render(true); }
        else if (a === 'back') { if (read()) close(true); else { detailed = false; render(true); } }
        else if (a === 'confirm') save({ ...prefs, necessary: true });
        else if (a === 'close') close(true);
        else if (b.dataset.group) { prefs = { ...prefs, [b.dataset.group]: b.getAttribute('aria-checked') !== 'true' }; b.setAttribute('aria-checked', String(prefs[b.dataset.group])); }
      });
    }
    document.documentElement.classList.add('consent-open'); el.classList.toggle('detailed', detailed);
    const head = `<div class="consent-copy"><p class="consent-k" aria-hidden="true"><b>C.00</b> Cookies</p><h2 id="consent-title" tabindex="-1">${esc(t(detailed ? 'Cookie preferences' : 'We use cookies'))}</h2>
      <p id="consent-desc">${esc(t('Essential storage only by default. Marketing cookies (Meta Pixel) load only if you accept them.'))} <a href="${cookiesHref}">${esc(t('Read our cookie policy'))}</a></p></div>`;
    el.innerHTML = `<div class="consent-in">${head}${detailed
      ? `<ul class="consent-groups">${GROUPS.map(([k, title, desc]) => `<li><div><p class="g-t" id="cg-${k}">${esc(t(title))}</p><p class="g-d">${esc(t(desc))}</p></div>${k === 'necessary'
          ? `<span class="g-on">${esc(t('Always on'))}</span>`
          : `<button type="button" class="switch" role="switch" aria-checked="${!!prefs[k]}" aria-labelledby="cg-${k}" data-group="${k}"><i aria-hidden="true"></i></button>`}</li>`).join('')}</ul>
        <div class="consent-actions"><button type="button" class="btn btn-primary" data-act="confirm">${esc(t('Confirm my choices'))}</button><button type="button" class="btn btn-ghost" data-act="accept">${esc(t('Accept all'))}</button><button type="button" class="btn btn-ghost" data-act="reject">${esc(t('Reject non-essential'))}</button><button type="button" class="btn btn-ghost" data-act="back">${esc(t(read() ? 'Close' : 'Back'))}</button></div>`
      : `<div class="consent-actions"><button type="button" class="btn btn-primary" data-act="accept">${esc(t('Accept all'))}</button><button type="button" class="btn btn-ghost" data-act="reject">${esc(t('Reject non-essential'))}</button><button type="button" class="btn btn-ghost" data-act="manage">${esc(t('Manage preferences'))}</button></div>`}</div>`;
    if (focus) el.querySelector('#consent-title').focus({ preventScroll: true });
  }
  const open = (from) => { const r = read(); if (r) prefs = { ...prefs, ...r.preferences, necessary: true }; opener = from || document.activeElement; detailed = true; render(true); };
  // footer control (and the same custom event the React pages use)
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-cookie-settings]'); if (b) { e.preventDefault(); open(b); } });
  addEventListener('open_cookie_settings', () => open(null));
  const stored = read();
  if (stored) { prefs = { ...prefs, ...stored.preferences, necessary: true }; apply(prefs); }
  else setTimeout(() => { if (!el && !read()) { detailed = false; render(false); } }, 500); // first visit: shown without taking focus
}
