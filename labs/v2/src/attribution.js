// Campaign attribution for enquiries, privacy-first. On the first page of a visit, the utm_* parameters and the
// referring site's host (never a full URL, never personal data) are kept in sessionStorage, for this tab only; they
// go into an enquiry's email when the visitor sends one. Same logic as src/lib/attribution.ts.
const KEY = 'ib-attr';
const UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'];
const clean = (v) => String(v || '').replace(/[^\w .\-+@/:]/g, '').slice(0, 80);

export function captureAttribution() {
  try {
    if (sessionStorage.getItem(KEY)) return; // first touch of the visit wins
    const q = new URLSearchParams(location.search), a = {};
    for (const k of UTM) if (q.get(k)) a[k] = clean(q.get(k));
    let ref = ''; try { const r = document.referrer && new URL(document.referrer); ref = r && r.host !== location.host ? r.host : ''; } catch (e) {}
    a.referrer = clean(ref); a.landing_page = clean(location.pathname);
    sessionStorage.setItem(KEY, JSON.stringify(a));
  } catch (e) { /* storage blocked: no attribution, nothing breaks */ }
}

export function attribution() {
  try { return JSON.parse(sessionStorage.getItem(KEY) || '{}'); } catch (e) { return {}; }
}
