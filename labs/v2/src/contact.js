import './page.js';
// Four-step intake. Answers stay in the page; the last step opens a pre-filled email for the visitor to send.
const form = document.getElementById('intake'), steps = [...form.querySelectorAll('[data-step]')];
const next = document.getElementById('next'), back = document.getElementById('back'), send = document.getElementById('send');
const err = document.getElementById('err'), live = document.getElementById('step-live'), stepN = document.getElementById('step-n');
const bars = [...form.querySelectorAll('.bars span')];
let cur = 0;

// a goal can be preselected from the offers on Capabilities (?goal=automate|product|web)
const pre = new URLSearchParams(location.search).get('goal');
if (pre) { const r = form.querySelector(`input[data-key="${pre}"]`); if (r) r.checked = true; }

const val = (n) => (form.elements[n]?.value || '').trim();
function check(i) {
  if (i === 0 && !form.querySelector('input[name="goal"]:checked')) return 'Choose the option closest to your goal.';
  if (i === 2 && !form.querySelector('input[name="timing"]:checked')) return 'Choose a timing.';
  if (i === 3) {
    if (!val('name')) return 'Please add your name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val('email'))) return 'Please add a valid email address.';
  }
  return '';
}
function show(i) {
  cur = i; steps.forEach((s, k) => (s.hidden = k !== i)); err.textContent = '';
  const n = Math.min(i + 1, 4); stepN.textContent = i === 4 ? 'Review' : `${n}/4`; bars.forEach((b, k) => b.classList.toggle('on', k <= Math.min(i, 3)));
  live.textContent = i === 4 ? 'Review your answers' : `Step ${n} of 4`;
  back.hidden = i === 0; next.hidden = i === 4; send.hidden = i !== 4;
  if (i === 4) review();
  const first = steps[i].querySelector('input:checked, input, textarea, a'); if (first && i > 0) first.focus({ preventScroll: false });
}
function review() {
  const rows = [['Goal', form.querySelector('input[name="goal"]:checked')?.value], ['Idea', val('idea') || '—'], ['Timing', form.querySelector('input[name="timing"]:checked')?.value], ['Name', val('name')], ['Email', val('email')], ['Company', val('company') || '—']];
  const dl = document.getElementById('summary'); dl.replaceChildren();
  for (const [k, v] of rows) { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; dl.append(dt, dd); }
  const body = rows.map(([k, v]) => `${k}: ${v}`).join('\n');
  send.href = `mailto:hello@innoviaburst.com?subject=${encodeURIComponent('New project: ' + rows[0][1])}&body=${encodeURIComponent(body)}`;
}
form.addEventListener('submit', (e) => { e.preventDefault(); const m = check(cur); if (m) { err.textContent = m; return; } show(cur + 1); });
back.addEventListener('click', () => show(Math.max(0, cur - 1)));
window.__intake = { show };
