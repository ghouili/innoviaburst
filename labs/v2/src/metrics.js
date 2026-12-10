// Privacy-first audience measurement (V2.1.1). Same logic and wire format as src/lib/metrics.ts (read it for the
// rules): same-origin beacons to /hit, logged by nginx without IP or user agent; no cookie, no storage, no identifier.
import { attribution } from './attribution.js';

const safe = (v, max = 60) => { const s = String(v ?? '').slice(0, max); return /@/.test(s) ? '' : s.replace(/[^\w .\-+/:]/g, ''); };

export function deviceClass() {
  const w = Math.min(window.innerWidth || 0, (window.screen && screen.width) || Infinity);
  return w < 768 ? 'mobile' : w < 1024 ? 'tablet' : 'desktop';
}

export function common() {
  const a = attribution();
  return { p: safe(location.pathname, 120), l: safe(document.documentElement.lang || '', 5), d: deviceClass(), s: safe(a.utm_source || a.referrer || 'direct'), m: safe(a.utm_medium), c: safe(a.utm_campaign) };
}

function send(path, q) {
  try {
    const url = path + '?' + new URLSearchParams(q);
    if (!navigator.sendBeacon?.(url)) fetch(url, { method: 'POST', keepalive: true }).catch(() => {});
  } catch (e) { /* measurement must never break the page */ }
}

export function track(event, props = {}) {
  const q = { e: safe(event, 30), ...common() };
  for (const [k, v] of Object.entries(props)) if (v) q[k] = safe(v);
  send('/hit', q);
}

export function leadBeacon(kind, props) {
  const q = { ...common() };
  for (const [k, v] of Object.entries(props)) q[k] = safe(v, 80);
  send('/' + kind, q);
}

let started = false;
export function startMetrics() {
  if (started) return;
  started = true;
  let external = true;
  try { external = !document.referrer || new URL(document.referrer).host !== location.host; } catch (e) {}
  const goal = new URLSearchParams(location.search).get('goal') || '';
  track('pageview', { v: external ? '1' : '', k: /^[a-z-]{1,32}$/.test(goal) ? goal : '' });
  const begun = new WeakSet();
  addEventListener('focusin', (e) => {
    const f = e.target?.closest?.('form');
    if (!f || begun.has(f) || !f.querySelector('input[type="email"]')) return;
    begun.add(f);
    track('form_start', { f: f.dataset.track || f.id || f.getAttribute('name') || 'form' });
  });
  addEventListener('click', (e) => {
    const a = e.target?.closest?.("a[href^='mailto:'], [data-track]");
    if (a) track(a.getAttribute('data-track') || 'email_click');
  }, { capture: true });
}
