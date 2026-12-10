/**
 * Privacy-first audience measurement (V2.1.1). Same logic and wire format as labs/v2/src/metrics.js.
 *
 * - Sends same-origin beacons to /hit; nginx logs them WITHOUT IP address or user agent (scripts/server).
 * - No cookie, no storage, no identifier, no fingerprint: a beacon carries only the event, the page path, the page
 *   language, a device class (from the viewport width), and the visit's source (utm_* / referring host, already
 *   kept for enquiries by attribution.ts). Values that look like an email address are dropped.
 * - A "visit" is a page view whose referrer is not this site (entry page), so no state is needed to count visits.
 * - Lead details never go here: /lead-ok and /lead-fail carry only form, service key, reason and page.
 * Reports: scripts/analytics/report.mjs (GitHub Actions "Analytics report").
 */
import { attribution } from "@/lib/attribution";

type Props = Record<string, string | undefined>;

const safe = (v: unknown, max = 60) => {
  const s = String(v ?? "").slice(0, max);
  return /@/.test(s) ? "" : s.replace(/[^\w .\-+/:]/g, "");
};

export function deviceClass(): "mobile" | "tablet" | "desktop" {
  const w = Math.min(window.innerWidth || 0, screen?.width || Infinity);
  return w < 768 ? "mobile" : w < 1024 ? "tablet" : "desktop";
}

/** The fields every beacon carries (also appended to /lead-ok and /lead-fail). */
export function common(): Record<string, string> {
  const a = attribution();
  return {
    p: safe(location.pathname, 120),
    l: safe(document.documentElement.lang || "", 5),
    d: deviceClass(),
    s: safe(a.utm_source || a.referrer || "direct"),
    m: safe(a.utm_medium),
    c: safe(a.utm_campaign),
  };
}

function send(path: string, q: Record<string, string>) {
  try {
    const url = `${path}?${new URLSearchParams(q)}`;
    if (!navigator.sendBeacon?.(url)) fetch(url, { method: "POST", keepalive: true }).catch(() => {});
  } catch {
    /* measurement must never break the page */
  }
}

export function track(event: string, props: Props = {}) {
  const q: Record<string, string> = { e: safe(event, 30), ...common() };
  for (const [k, v] of Object.entries(props)) if (v) q[k] = safe(v);
  send("/hit", q);
}

/** Lead outcome beacons keep their own logs (V2.1) and gain the common fields. */
export function leadBeacon(kind: "lead-ok" | "lead-fail", props: Props) {
  const q: Record<string, string> = { ...common() };
  for (const [k, v] of Object.entries(props)) q[k] = safe(v, 80);
  send(`/${kind}`, q);
}

let started = false;
/** Page views (incl. client-side navigation), form starts, email clicks. Call once per document. */
export function startMetrics() {
  if (started || typeof window === "undefined") return;
  started = true;
  let entry = true;
  const pv = () => {
    let external = true;
    try { external = !document.referrer || new URL(document.referrer).host !== location.host; } catch { /* keep */ }
    const goal = new URLSearchParams(location.search).get("goal") || "";
    track("pageview", { v: entry && external ? "1" : "", k: /^[a-z-]{1,32}$/.test(goal) ? goal : "" });
    entry = false;
  };
  pv();
  let last = location.pathname;
  const onNav = () => { if (location.pathname !== last) { last = location.pathname; pv(); } };
  for (const m of ["pushState", "replaceState"] as const) {
    const orig = history[m].bind(history);
    history[m] = ((...args: Parameters<History["pushState"]>) => { orig(...args); setTimeout(onNav, 0); }) as History[typeof m];
  }
  addEventListener("popstate", onNav);
  const begun = new WeakSet<HTMLFormElement>();
  addEventListener("focusin", (e) => {
    const f = (e.target as Element | null)?.closest?.("form");
    if (!f || begun.has(f) || !f.querySelector('input[type="email"]')) return;
    begun.add(f);
    track("form_start", { f: f.dataset.track || f.id || f.getAttribute("name") || "form" });
  });
  addEventListener("click", (e) => {
    const a = (e.target as Element | null)?.closest?.("a[href^='mailto:'], [data-track]");
    if (!a) return;
    const t = a.getAttribute("data-track");
    track(t || "email_click");
  }, { capture: true });
}
