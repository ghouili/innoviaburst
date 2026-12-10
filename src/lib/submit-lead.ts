/**
 * The one place a lead leaves the browser.
 *
 * Every form on the site used to hand-roll its own submit, which is why they
 * drifted apart — three input styles, two email regexes, one form with no
 * consent checkbox, and all of them resolving a `setTimeout` and then claiming
 * success. This is the single transport they now share.
 *
 * Transport is EmailJS. The site is a static bundle with no backend, and a
 * browser cannot open an SMTP connection, so the send is brokered: EmailJS
 * holds an OAuth connection to the Gmail account (set up once in their
 * dashboard) and relays through it. The mail genuinely comes from that account,
 * and no credential of ours exists in this bundle — which is the point. There
 * is no App Password to leak, because there is no App Password.
 *
 * The three VITE_EMAILJS_* values ARE public, deliberately: the public key can
 * only trigger the template we defined, with the content we defined. What
 * actually stops another site spending our quota is the origin allowlist in the
 * EmailJS dashboard, under Domains. Set it.
 *
 * The email body is built HERE rather than in an EmailJS template, and passed
 * as a single `message` variable. Their templates are flat variable
 * substitution, and our four lead types carry different field sets — one
 * pre-rendered block keeps all of them legible without needing a template per
 * type (the free plan allows two).
 */

import emailjs from "@emailjs/browser";
import { humanCheck } from "@/lib/human-check";
import { attribution } from "@/lib/attribution";

const SERVICE_ID = (import.meta.env.VITE_EMAILJS_SERVICE_ID as string | undefined) ?? "";
const TEMPLATE_ID = (import.meta.env.VITE_EMAILJS_TEMPLATE_ID as string | undefined) ?? "";
const PUBLIC_KEY = (import.meta.env.VITE_EMAILJS_PUBLIC_KEY as string | undefined) ?? "";

export type LeadType = "booking" | "request" | "training" | "newsletter";

export interface LeadPayload {
  type: LeadType;
  email: string;
  name?: string;
  company?: string;
  role?: string;
  goal?: string;
  /** Pre-filled subject from the page the visitor came from. */
  interestedIn?: string;
  message?: string;
  /** Which surface submitted it, e.g. "booking_modal", "footer". */
  source?: string;
  consent?: boolean;
  consentVersion?: string;
  consentText?: string;
  /** Form-specific fields that do not fit the shared shape. */
  extra?: Record<string, string | number | boolean | undefined>;
}

export type LeadFailure = "not_configured" | "network" | "server" | "timeout" | "throttled" | "captcha" | "captcha_unavailable";

/**
 * Never throws, and never reports success it cannot verify. `not_configured`
 * exists so missing keys surface as a visible error instead of the silent
 * fake-success the newsletter hook used to do.
 *
 * Deliberately a flat shape rather than a discriminated union: this project
 * compiles with `strict: false`, under which narrowing on a boolean literal
 * discriminant does not work, so `result.reason` would not type-check in the
 * else branch.
 */
export interface LeadResult {
  ok: boolean;
  reason?: LeadFailure;
  status?: number;
}

/** Reads better than `booking` in an inbox subject line. */
const TYPE_LABEL: Record<LeadType, string> = {
  booking: "booking request",
  request: "scope request",
  training: "training enquiry",
  newsletter: "newsletter signup",
};

const FIELD_LABEL: Record<string, string> = {
  type: "Type",
  name: "Name",
  email: "Email",
  company: "Company",
  role: "Role",
  goal: "What they want to automate",
  interestedIn: "Came from",
  message: "Message",
  source: "Form",
  consent: "Marketing consent",
  consentVersion: "Consent version",
  consentText: "Consent text shown",
  sourcePath: "Page",
  leadMagnet: "Lead magnet",
  tools: "Tools they use",
  timeline: "Timeline",
  tracks: "Tracks",
  format: "Format",
  teamSize: "Team size",
  timeframe: "Timeframe",
  preferredDates: "Preferred dates",
  delivers: "What they deliver",
  accreditations: "Accreditations",
  variant: "A/B variant",
};

/** Fallback for any key without an explicit label: camelCase -> Sentence case. */
function humanise(key: string): string {
  const spaced = key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** The readable block the template prints as {{message}}. */
function buildMessage(payload: LeadPayload): string {
  const { extra, ...fields } = payload;
  const rows: Array<[string, string]> = [];
  const push = (k: string, v: unknown) => {
    if (v === undefined || v === null || v === "") return;
    rows.push([FIELD_LABEL[k] ?? humanise(k), String(v)]);
  };

  for (const [k, v] of Object.entries(fields)) push(k, v);
  if (extra) for (const [k, v] of Object.entries(extra)) push(k, v);
  push("sourcePath", typeof window !== "undefined" ? window.location.pathname : "");
  rows.push(["Received", new Date().toISOString()]);

  const width = Math.max(...rows.map(([l]) => l.length));
  return rows.map(([l, v]) => `${l.padEnd(width)}  ${v}`).join("\n");
}

/** A send that has not answered after this long is treated as failed, so the visitor gets the email fallback. */
const SEND_TIMEOUT_MS = 15_000;

/** Markup has no place in an email subject or sender name (the template may not escape it). */
const plain = (s: string) => s.replace(/[<>]/g, "").trim();

/**
 * Every failed send is reported to our own server (nginx logs `/lead-fail`, see nginx.prod.conf), so a
 * full EmailJS quota or an outage is noticed the same day instead of at the end of the month. The beacon
 * carries the reason, the status and the page, never what the visitor typed.
 */
export function reportLeadFailure(result: LeadResult, form: string): void {
  if (result.ok || result.reason === "not_configured" || result.reason === "throttled" || result.reason === "captcha") return;
  try {
    const q = new URLSearchParams({ r: result.reason ?? "unknown", s: String(result.status ?? 0), f: form, p: location.pathname });
    navigator.sendBeacon?.(`/lead-fail?${q}`);
  } catch {
    /* reporting must never break the form */
  }
}

/** Conversion measurement without cookies or identifiers: see reportLeadFailure, and labs/v2/src/submit-lead.js. */
function reportLeadSuccess(form: string): void {
  try {
    let ref = "";
    try { const r = document.referrer ? new URL(document.referrer) : null; ref = r && r.host !== location.host ? r.host : ""; } catch { /* no referrer */ }
    navigator.sendBeacon?.(`/lead-ok?${new URLSearchParams({ f: form, p: location.pathname, ref })}`);
  } catch {
    /* measurement must never break the form */
  }
}

const RESEND_AFTER_MS = 30_000, SENT_KEY = "ib-lead-sent";
function recentlySent(): boolean {
  try { return Date.now() - Number(localStorage.getItem(SENT_KEY) || 0) < RESEND_AFTER_MS; } catch { return false; }
}
function markSent(): void {
  try { localStorage.setItem(SENT_KEY, String(Date.now())); } catch { /* storage blocked */ }
}

/** A short, unique reference per enquiry: IB-YYMMDD-XXXXX (same format as the V2 contact form). */
export function newReference(): string {
  const d = new Date(), p = (n: number) => String(n).padStart(2, "0");
  const r = Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("");
  return `IB-${String(d.getFullYear()).slice(2)}${p(d.getMonth() + 1)}${p(d.getDate())}-${r}`;
}

export async function submitLead(payload: LeadPayload): Promise<LeadResult> {
  const result = await send(payload);
  if (result.ok) reportLeadSuccess(payload.type);
  else reportLeadFailure(result, payload.type);
  return result;
}

async function send(payload: LeadPayload): Promise<LeadResult> {
  if (!SERVICE_ID || !TEMPLATE_ID || !PUBLIC_KEY) {
    // Loud in dev, silent in prod — but either way the caller shows an error
    // rather than a success screen.
    if (import.meta.env.DEV) {
      console.warn(
        "[submitLead] VITE_EMAILJS_SERVICE_ID / _TEMPLATE_ID / _PUBLIC_KEY are not " +
          "all set — the lead was NOT sent.",
      );
    }
    return { ok: false, reason: "not_configured" };
  }
  // the same browser cannot send again for 30 s after a success (double clicks, reload and resend); failures never count
  if (recentlySent()) return { ok: false, reason: "throttled" };
  // the human check comes before the send: EmailJS rejects a send without a valid token once enforcement is on
  const check = await humanCheck();
  if (!check.token && check.reason) return { ok: false, reason: check.reason };
  const lang = (typeof document !== "undefined" && document.documentElement.lang.startsWith("fr")) ? "fr" : "en";
  const a = attribution();

  /**
   * Template variables. Keep these names in sync with the EmailJS template:
   * {{subject}}, {{from_name}}, {{reply_to}}, {{lead_type}}, {{message}}.
   * `reply_to` is the one that matters day to day — it makes Reply in your
   * inbox answer the person who filled the form.
   */
  const params = {
    // the EmailJS template's subject field holds at most 70 characters (Free plan): a long name is cut, not refused
    subject: `New ${TYPE_LABEL[payload.type]}: ${plain(payload.name || payload.email)}`.slice(0, 70),
    from_name: plain(payload.name || payload.email),
    reply_to: payload.email,
    lead_type: payload.type,
    message: buildMessage(payload),
    // additions (the templates may use them; the five above are unchanged)
    lang_fr: lang === "fr" ? "1" : "",
    lang_en: lang === "fr" ? "" : "1",
    request_topic: plain(payload.interestedIn || payload.goal || TYPE_LABEL[payload.type]).slice(0, 80),
    company: plain(payload.company || "").slice(0, 120),
    timeline: plain(String(payload.extra?.timeframe ?? payload.extra?.timeline ?? "")).slice(0, 80),
    page: location.pathname,
    submitted_at: new Date().toISOString(),
    reference: newReference(),
    utm_source: a.utm_source || "",
    utm_medium: a.utm_medium || "",
    utm_campaign: a.utm_campaign || "",
    utm_content: a.utm_content || "",
    referrer: a.referrer || "",
    landing_page: a.landing_page || "",
    ...(check.token ? { "g-recaptcha-response": check.token } : {}),
  };

  try {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject({ timeout: true }), SEND_TIMEOUT_MS);
    });
    const response = await Promise.race([emailjs.send(SERVICE_ID, TEMPLATE_ID, params, { publicKey: PUBLIC_KEY }), timeout]).finally(() => clearTimeout(timer));
    // The SDK rejects on failure, so reaching here with a 2xx is a real send.
    if (response.status >= 200 && response.status < 300) { markSent(); return { ok: true }; }
    return { ok: false, reason: "server", status: response.status };
  } catch (err) {
    // EmailJSResponseStatus carries a numeric status; a genuine network failure
    // does not. Distinguishing them keeps the caller's message honest.
    if ((err as { timeout?: boolean })?.timeout) return { ok: false, reason: "timeout" };
    const status = (err as { status?: number })?.status;
    if (typeof status === "number" && status > 0) {
      return { ok: false, reason: "server", status };
    }
    return { ok: false, reason: "network" };
  }
}

/** True when all three EmailJS values are present. */
export const isLeadCaptureConfigured = (): boolean =>
  SERVICE_ID !== "" && TEMPLATE_ID !== "" && PUBLIC_KEY !== "";
