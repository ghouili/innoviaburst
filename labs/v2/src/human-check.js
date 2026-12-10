// Human check (reCAPTCHA v2, "I'm not a robot") shown just before a lead is sent.
// EmailJS verifies the token server-side (template setting), which is the only check a direct API call cannot skip.
// Google's script loads only here, when the visitor sends: never on page load. Same module as src/lib/human-check.ts.
import { t, lang } from './i18n.js';

export const SITE_KEY = import.meta.env.VITE_RECAPTCHA_SITE_KEY || '';
const LOAD_TIMEOUT_MS = 15000;
let loading = null, pending = null;

function loadScript() {
  if (window.grecaptcha?.render) return Promise.resolve(window.grecaptcha);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const timer = setTimeout(() => { loading = null; reject(new Error('timeout')); }, LOAD_TIMEOUT_MS);
    window.__ibRecaptchaReady = () => { clearTimeout(timer); resolve(window.grecaptcha); };
    const s = document.createElement('script');
    s.src = `https://www.google.com/recaptcha/api.js?onload=__ibRecaptchaReady&render=explicit&hl=${lang === 'fr' ? 'fr' : 'en'}`;
    s.async = true; s.defer = true;
    s.onerror = () => { clearTimeout(timer); loading = null; s.remove(); reject(new Error('blocked')); };
    document.head.appendChild(s);
  });
  return loading;
}

function palette() {
  const light = document.documentElement.dataset.theme === 'light';
  return light ? { bg: '#F4F2ED', ink: '#111214', line: 'rgba(17,18,20,.24)', theme: 'light' } : { bg: '#111214', ink: '#F4F2ED', line: 'rgba(244,242,237,.24)', theme: 'dark' };
}

/**
 * Resolves { token } once the visitor passes the check, or { reason } when they cancel ('captcha')
 * or the check cannot load ('captcha_unavailable': blocked, offline, timed out). One dialog at a time.
 */
export function humanCheck() {
  if (!SITE_KEY) return Promise.resolve({ token: '' }); // not configured (local builds): nothing to verify
  if (pending) return pending;
  pending = new Promise((resolve) => {
    const p = palette();
    const dlg = document.createElement('dialog');
    dlg.className = 'human-check';
    dlg.setAttribute('aria-labelledby', 'hc-title');
    dlg.style.cssText = `max-width:min(92vw,380px);padding:24px;border:1px solid ${p.line};background:${p.bg};color:${p.ink};font:16px/1.45 Inter,system-ui,sans-serif;`;
    dlg.innerHTML = `<h2 id="hc-title" style="margin:0 0 6px;font:700 20px/1.2 'Space Grotesk',Inter,sans-serif">${t('One last check')}</h2>
      <p id="hc-text" style="margin:0 0 16px;font-size:15px">${t('Tick the box to confirm you are a person. Your brief is sent right after.')}</p>
      <div id="hc-widget" style="min-height:78px"></div>
      <p id="hc-status" role="status" style="margin:12px 0 0;font-size:14px;min-height:1.4em"></p>
      <button type="button" id="hc-cancel" style="margin-top:12px;padding:10px 16px;min-height:44px;background:none;color:inherit;border:1px solid ${p.line};font:inherit;cursor:pointer">${t('Cancel')}</button>`;
    document.body.appendChild(dlg);
    const status = dlg.querySelector('#hc-status');
    let done = false;
    const finish = (r) => { if (done) return; done = true; pending = null; try { dlg.close(); } catch (e) {} dlg.remove(); resolve(r); };
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); finish({ reason: 'captcha' }); }); // Esc
    dlg.querySelector('#hc-cancel').addEventListener('click', () => finish({ reason: 'captcha' }));
    try { dlg.showModal(); } catch (e) { dlg.setAttribute('open', ''); }
    status.textContent = t('Loading the check…');
    loadScript().then((g) => {
      if (done) return;
      status.textContent = '';
      g.render(dlg.querySelector('#hc-widget'), {
        sitekey: SITE_KEY, theme: p.theme,
        callback: (token) => finish({ token }),
        'expired-callback': () => { status.textContent = t('The check expired. Please tick the box again.'); },
        'error-callback': () => { status.textContent = t('The check could not connect. Check your connection, or send your brief by email.'); },
      });
      // the checkbox lives in Google's iframe: move focus to it for keyboard users
      setTimeout(() => dlg.querySelector('#hc-widget iframe')?.focus(), 300);
    }).catch(() => finish({ reason: 'captcha_unavailable' }));
  });
  return pending;
}
