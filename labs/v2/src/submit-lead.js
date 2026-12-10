// Port of production src/lib/submit-lead.ts for the V2 lab: same EmailJS template contract
// ({{subject}}, {{from_name}}, {{reply_to}}, {{lead_type}}, {{message}}), same rule:
// never throw, never claim a success it cannot verify.
import { t, lang } from './i18n.js';
import { humanCheck } from './human-check.js';
import { attribution } from './attribution.js';
const SERVICE_ID = import.meta.env.VITE_EMAILJS_SERVICE_ID || '';
const TEMPLATE_ID = import.meta.env.VITE_EMAILJS_TEMPLATE_ID || '';
const PUBLIC_KEY = import.meta.env.VITE_EMAILJS_PUBLIC_KEY || '';
export const leadConfigured = !!(SERVICE_ID && TEMPLATE_ID && PUBLIC_KEY);

// a send that has not answered after this long is treated as failed: the visitor gets the email fallback
const SEND_TIMEOUT_MS = 15000;
// after a successful send, the same browser cannot send again for a short while (double clicks, a reload and
// a second send). Only successes are recorded, so a visitor can always retry after a failure.
const RESEND_AFTER_MS = 30000, SENT_KEY = 'ib-lead-sent';
const recentlySent = () => { try { return Date.now() - Number(localStorage.getItem(SENT_KEY) || 0) < RESEND_AFTER_MS; } catch (e) { return false; } };
const markSent = () => { try { localStorage.setItem(SENT_KEY, String(Date.now())); } catch (e) {} };
// markup has no place in an email subject or sender name (the template may not escape it)
const plain = (s) => String(s || '').replace(/[<>]/g, '').trim();

export function buildMessage(rows) {
  const all = [...rows, ['Page', location.pathname], ['Received', new Date().toISOString()]].filter(([, v]) => v);
  const w = Math.max(...all.map(([l]) => l.length));
  return all.map(([l, v]) => `${l.padEnd(w)}  ${v}`).join('\n');
}

// Every failed send is reported to our own server (nginx logs /lead-fail, see nginx.prod.conf), so a full
// EmailJS quota or an outage is noticed the same day. Reason, status and page only: never what was typed.
// Conversion measurement, privacy-first: on a confirmed send, one beacon to our own server with the form, the
// intent the visitor chose, the page and the referring site's host (to compare organic channels). No cookie, no
// storage, no identifier, no third party, nothing the visitor typed. nginx writes it to a log (nginx.prod.conf).
function reportSuccess(goal) {
  try {
    let ref = ''; try { const r = document.referrer && new URL(document.referrer); ref = r && r.host !== location.host ? r.host : ''; } catch (e) {}
    navigator.sendBeacon?.('/lead-ok?' + new URLSearchParams({ f: 'intake', g: goal || '', p: location.pathname, ref }));
  } catch (e) {}
}
function reportFailure(r) {
  if (r.ok || r.reason === 'not_configured' || r.reason === 'throttled' || r.reason === 'captcha') return;
  try { navigator.sendBeacon?.('/lead-fail?' + new URLSearchParams({ r: r.reason, s: String(r.status ?? 0), f: 'intake', p: location.pathname })); } catch (e) {}
}

// a short, unique reference per enquiry (in the email, and quotable by the visitor): IB-YYMMDD-XXXXX
export function newReference() {
  const d = new Date(), p = (n) => String(n).padStart(2, '0');
  const r = Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
  return `IB-${String(d.getFullYear()).slice(2)}${p(d.getMonth() + 1)}${p(d.getDate())}-${r}`;
}

async function send({ name, email, rows, goal, goalLabel, company, timing, reference }) {
  if (!leadConfigured) return { ok: false, reason: 'not_configured' };
  if (recentlySent()) return { ok: false, reason: 'throttled' };
  // the human check comes before the send: EmailJS rejects a send without a valid token once enforcement is on
  const check = await humanCheck();
  if (!check.token && check.reason) return { ok: false, reason: check.reason };
  let timer;
  try {
    const { default: emailjs } = await import('@emailjs/browser');
    const who = plain(name || email);
    const a = attribution();
    // the EmailJS template's subject field holds at most 70 characters (Free plan): a long name is cut, not refused.
    // subject/from_name/reply_to/lead_type/message are unchanged (T01); the rest are additions the templates may use.
    const params = {
      subject: (t('New scope request: ') + who).slice(0, 70), from_name: who, reply_to: email, lead_type: 'request', message: buildMessage(rows),
      lang_fr: lang === 'fr' ? '1' : '', lang_en: lang === 'fr' ? '' : '1',
      request_topic: plain(goalLabel || '').slice(0, 80), request_key: goal || '', company: plain(company || '').slice(0, 120), timeline: plain(timing || '').slice(0, 80),
      page: location.pathname, submitted_at: new Date().toISOString(), reference: reference || newReference(),
      utm_source: a.utm_source || '', utm_medium: a.utm_medium || '', utm_campaign: a.utm_campaign || '', utm_content: a.utm_content || '',
      referrer: a.referrer || '', landing_page: a.landing_page || '',
    };
    if (check.token) params['g-recaptcha-response'] = check.token;
    const timeout = new Promise((_, rej) => { timer = setTimeout(() => rej({ timeout: true }), SEND_TIMEOUT_MS); });
    const res = await Promise.race([emailjs.send(SERVICE_ID, TEMPLATE_ID, params, { publicKey: PUBLIC_KEY }), timeout]);
    if (res.status === 200) { markSent(); return { ok: true }; }
    return { ok: false, reason: 'server', status: res.status };
  } catch (e) {
    if (e && e.timeout) return { ok: false, reason: 'timeout' };
    return { ok: false, reason: e && typeof e.status === 'number' ? 'server' : 'network', status: e?.status };
  } finally { clearTimeout(timer); }
}

export async function submitLead(lead) {
  const r = await send(lead);
  if (r.ok) reportSuccess(lead.goal); else reportFailure(r);
  return r;
}
