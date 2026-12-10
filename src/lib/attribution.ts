/**
 * Campaign attribution for enquiries, privacy-first: on the first page of a visit, the utm_* parameters and the
 * referring site's host (never a full URL, never personal data) are kept in sessionStorage for this tab only, and
 * go into an enquiry's email when one is sent. Same logic and storage key as labs/v2/src/attribution.js, so a visit
 * that moves between V2 and React pages keeps one first touch.
 */
const KEY = "ib-attr";
const UTM = ["utm_source", "utm_medium", "utm_campaign", "utm_content"] as const;
const clean = (v: unknown) => String(v ?? "").replace(/[^\w .\-+@/:]/g, "").slice(0, 80);

export type Attribution = Partial<Record<(typeof UTM)[number] | "referrer" | "landing_page", string>>;

export function captureAttribution(): void {
  try {
    if (sessionStorage.getItem(KEY)) return; // first touch of the visit wins
    const q = new URLSearchParams(location.search);
    const a: Attribution = {};
    for (const k of UTM) if (q.get(k)) a[k] = clean(q.get(k));
    let ref = "";
    try { const r = document.referrer ? new URL(document.referrer) : null; ref = r && r.host !== location.host ? r.host : ""; } catch { /* no referrer */ }
    a.referrer = clean(ref);
    a.landing_page = clean(location.pathname);
    sessionStorage.setItem(KEY, JSON.stringify(a));
  } catch {
    /* storage blocked: no attribution, nothing breaks */
  }
}

export function attribution(): Attribution {
  try { return JSON.parse(sessionStorage.getItem(KEY) || "{}"); } catch { return {}; }
}
