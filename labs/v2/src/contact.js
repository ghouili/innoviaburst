import './page.js';
import { t } from './i18n.js';
import { leadConfigured, submitLead } from './submit-lead.js';
// Four-step intake. Answers stay in the page; the last step opens a pre-filled email for the visitor to send.
const form = document.getElementById('intake'), steps = [...form.querySelectorAll('[data-step]')];
const next = document.getElementById('next'), back = document.getElementById('back'), send = document.getElementById('send'), submit = document.getElementById('submit');
const navEl = form.querySelector('.form-nav');
let rowsNow = [];
const err = document.getElementById('err'), live = document.getElementById('step-live'), stepN = document.getElementById('step-n');
const bars = [...form.querySelectorAll('.bars span')];
let cur = 0;

// a goal can be preselected from the offers on Capabilities (?goal=automate|product|web)
const pre = new URLSearchParams(location.search).get('goal');
if (pre) { const r = form.querySelector(`input[data-key="${pre}"]`); if (r) r.checked = true; }

// answers survive a reload for this session only
const KEY = 'ib-intake';
try { const saved = JSON.parse(sessionStorage.getItem(KEY) || '{}'); for (const [k, v] of Object.entries(saved)) { const els = form.querySelectorAll(`[name="${k}"]`); els.forEach((el) => { if (el.type === 'radio') el.checked = el.value === v; else el.value = v; }); } } catch (e) {}
form.addEventListener('input', () => { const d = {}; new FormData(form).forEach((v, k) => { if (k !== 'hp_confirm') d[k] = v; }); try { sessionStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} });
const val = (n) => (form.elements[n]?.value || '').trim();
// the field at fault is marked for assistive tech and focused; typing in it clears the mark
function invalid(n) { const el = form.elements[n]; if (!el) return; el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', 'err'); el.focus(); }
function clearInvalid() { form.querySelectorAll('[aria-invalid]').forEach((el) => { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); }); }
form.addEventListener('input', (e) => { if (e.target.hasAttribute?.('aria-invalid')) { e.target.removeAttribute('aria-invalid'); e.target.removeAttribute('aria-describedby'); err.textContent = ''; } });
function check(i) {
  clearInvalid();
  if (i === 0 && !form.querySelector('input[name="goal"]:checked')) return t('Choose the option closest to your goal.');
  if (i === 2 && !form.querySelector('input[name="timing"]:checked')) return t('Choose a timing.');
  if (i === 3) {
    if (!val('name')) { invalid('name'); return t('Please add your name.'); }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val('email'))) { invalid('email'); return t('Please add a valid email address.'); }
  }
  return '';
}
function show(i) {
  cur = i; try { if (i < 5) sessionStorage.setItem(KEY + '-step', String(i)); else sessionStorage.removeItem(KEY + '-step'); } catch (e) {} steps.forEach((s, k) => (s.hidden = k !== i)); err.textContent = '';
  const n = Math.min(i + 1, 4); stepN.textContent = i >= 4 ? t(i === 5 ? 'Sent' : 'Review') : `${n}/4`; bars.forEach((b, k) => b.classList.toggle('on', k <= Math.min(i, 3)));
  live.textContent = i === 5 ? t('Your brief was sent.') : i === 4 ? t('Review your answers') : `${t('Step')} ${n} ${t('of')} 4`;
  back.hidden = i === 0 || i === 5; next.hidden = i >= 4; send.hidden = !(i === 4 && !leadConfigured); submit.hidden = !(i === 4 && leadConfigured);
  navEl.hidden = i === 5; if (i === 5) { steps[i].focus(); return; }
  if (i === 4) review();
  const first = steps[i].querySelector('input:checked, input, textarea, a'); if (first && i > 0) first.focus({ preventScroll: false });
}
function review() {
  const rows = [[t('Goal'), form.querySelector('input[name="goal"]:checked')?.value], [t('Idea'), val('idea') || '-'], [t('Timing'), form.querySelector('input[name="timing"]:checked')?.value], [t('Name'), val('name')], [t('Email'), val('email')], [t('Company'), val('company') || '-']];
  const dl = document.getElementById('summary'); dl.replaceChildren();
  for (const [k, v] of rows) { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; dl.append(dt, dd); }
  rowsNow = rows;
  const body = rows.map(([k, v]) => `${k}: ${v}`).join('\n');
  send.href = `mailto:hello@innoviaburst.com?subject=${encodeURIComponent(t('New project: ') + rows[0][1])}&body=${encodeURIComponent(body)}`;
}
form.addEventListener('submit', (e) => { e.preventDefault(); const m = check(cur); if (m) { err.textContent = m; return; } show(cur + 1); });
back.addEventListener('click', () => show(Math.max(0, cur - 1)));
// the note under the summary says what really happens: the form provider when it is set up, the visitor's own mail app otherwise
if (!leadConfigured) document.getElementById('send-note').textContent = t('The button opens an email with your answers in your own mail app.');
submit.addEventListener('click', async () => {
  // honeypot: a real visitor never sees or fills this field. A filled one is dropped without a word and nothing is sent
  if (val('hp_confirm')) { try { sessionStorage.removeItem(KEY); sessionStorage.removeItem(KEY + '-step'); } catch (e) {} document.getElementById('done-email').textContent = val('email'); show(5); return; }
  submit.disabled = true; submit.firstChild.textContent = t('Sending… '); err.textContent = '';
  const r = await submitLead({ name: val('name'), email: val('email'), rows: rowsNow });
  submit.disabled = false; submit.firstChild.textContent = t('Send brief ');
  if (r.ok) { try { sessionStorage.removeItem(KEY); sessionStorage.removeItem(KEY + '-step'); } catch (e) {} document.getElementById('done-email').textContent = val('email'); show(5); return; }
  // never a silent failure: say so, and offer the email route with the same answers
  err.textContent = t('That did not go through. You can send the same answers by email instead.');
  send.hidden = false;
});
// a reload keeps the visitor where they were: back on the review step when every answer it needs is there
try {
  const s = +sessionStorage.getItem(KEY + '-step') || 0;
  if (s > 0) { let ok = 0; while (ok < Math.min(s, 4) && !check(ok)) ok++; clearInvalid(); if (ok > 0) show(ok); }
} catch (e) {}
if (new URLSearchParams(location.search).has('debug') || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) window.__intake = { show }; // QA hook: local or ?debug only
