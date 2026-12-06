import './page.js';
import { t } from './i18n.js';
// Illustrative automation flow: request → AI classification → human approval. No data leaves the page.
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const nodes = [...document.querySelectorAll('#sim .node')], wires = [...document.querySelectorAll('#sim .wire')];
const log = document.getElementById('sim-log'), run = document.getElementById('sim-run');
const SAMPLES = {
  billing: ['Request received: "Our invoice INV-1041 shows the wrong address, can you resend it?"', 'Classified as Billing · address correction. Draft reply and corrected invoice prepared.'],
  support: ['Request received: "I cannot log in since this morning, the reset link expired."', 'Classified as Support · access issue. Fresh reset link and a short reply prepared.'],
  sales: ['Request received: "Could you quote an automation for our onboarding emails?"', 'Classified as Sales · new scope. Meeting slots and a scoping note prepared.'],
};
let sample = 'billing';
document.querySelectorAll('.sim-pick .chip').forEach((b) => b.addEventListener('click', () => { sample = b.dataset.s; document.querySelectorAll('.sim-pick .chip').forEach((c) => c.setAttribute('aria-pressed', String(c === b))); }));
const stepsFor = () => [...SAMPLES[sample], 'Waiting for a person to approve. Nothing is sent until they do.'].map(t);
const wait = (ms) => new Promise((r) => setTimeout(r, reduced ? 0 : ms));
run.addEventListener('click', async () => {
  run.disabled = true;
  nodes.forEach((n) => n.classList.remove('active', 'done')); wires.forEach((w) => w.style.setProperty('--w', 0));
  const steps = stepsFor();
  for (let i = 0; i < nodes.length; i++) {
    nodes[i].classList.add('active'); log.textContent = steps[i];
    await wait(1500);
    if (i < nodes.length - 1) { nodes[i].classList.replace('active', 'done'); wires[i].style.setProperty('--w', 1); await wait(450); }
  }
  run.disabled = false; run.textContent = t('↻ Run again');
});
