// Port of production src/lib/submit-lead.ts for the V2 lab: same EmailJS template contract
// ({{subject}}, {{from_name}}, {{reply_to}}, {{lead_type}}, {{message}}), same rule:
// never throw, never claim a success it cannot verify.
const SERVICE_ID = import.meta.env.VITE_EMAILJS_SERVICE_ID || '';
const TEMPLATE_ID = import.meta.env.VITE_EMAILJS_TEMPLATE_ID || '';
const PUBLIC_KEY = import.meta.env.VITE_EMAILJS_PUBLIC_KEY || '';
export const leadConfigured = !!(SERVICE_ID && TEMPLATE_ID && PUBLIC_KEY);

export function buildMessage(rows) {
  const all = [...rows, ['Page', location.pathname], ['Received', new Date().toISOString()]].filter(([, v]) => v);
  const w = Math.max(...all.map(([l]) => l.length));
  return all.map(([l, v]) => `${l.padEnd(w)}  ${v}`).join('\n');
}

export async function submitLead({ name, email, rows }) {
  if (!leadConfigured) return { ok: false, reason: 'not_configured' };
  try {
    const { default: emailjs } = await import('@emailjs/browser');
    const params = { subject: `New scope request — ${name || email}`, from_name: name || email, reply_to: email, lead_type: 'request', message: buildMessage(rows) };
    const res = await emailjs.send(SERVICE_ID, TEMPLATE_ID, params, { publicKey: PUBLIC_KEY });
    return res.status === 200 ? { ok: true } : { ok: false, reason: 'server', status: res.status };
  } catch (e) {
    return { ok: false, reason: e && typeof e.status === 'number' ? 'server' : 'network', status: e?.status };
  }
}
