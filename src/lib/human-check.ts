/**
 * Human check (reCAPTCHA v2, "I'm not a robot") shown just before a lead is sent, for every React form
 * (booking, request, MVP landing page, training, newsletter, resources). EmailJS verifies the token server-side
 * (template setting), the only check a direct API call cannot skip. Google's script loads only here, when the
 * visitor sends: never on page load. Same behaviour as labs/v2/src/human-check.js.
 */
export const RECAPTCHA_SITE_KEY = (import.meta.env.VITE_RECAPTCHA_SITE_KEY as string | undefined) ?? "";
const LOAD_TIMEOUT_MS = 15_000;

export type HumanCheckResult = { token: string; reason?: undefined } | { token?: undefined; reason: "captcha" | "captcha_unavailable" };

interface Grecaptcha {
  render: (el: HTMLElement, opts: Record<string, unknown>) => number;
}
declare global {
  interface Window { grecaptcha?: Grecaptcha; __ibRecaptchaReady?: () => void }
}

const STRINGS = {
  en: {
    title: "One last check",
    text: "Tick the box to confirm you are a person. Your request is sent right after.",
    loading: "Loading the check…",
    expired: "The check expired. Please tick the box again.",
    error: "The check could not connect. Check your connection, or email us at contact@innoviaburst.com.",
    cancel: "Cancel",
  },
  fr: {
    title: "Une dernière vérification",
    text: "Cochez la case pour confirmer que vous êtes une personne. Votre demande part juste après.",
    loading: "Chargement de la vérification…",
    expired: "La vérification a expiré. Cochez à nouveau la case.",
    error: "La vérification n’a pas pu se connecter. Vérifiez votre connexion, ou écrivez-nous à contact@innoviaburst.com.",
    cancel: "Annuler",
  },
};

let loading: Promise<Grecaptcha> | null = null;
let pending: Promise<HumanCheckResult> | null = null;

function loadScript(lang: "en" | "fr"): Promise<Grecaptcha> {
  if (window.grecaptcha?.render) return Promise.resolve(window.grecaptcha);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const timer = setTimeout(() => { loading = null; reject(new Error("timeout")); }, LOAD_TIMEOUT_MS);
    window.__ibRecaptchaReady = () => { clearTimeout(timer); resolve(window.grecaptcha as Grecaptcha); };
    const s = document.createElement("script");
    s.src = `https://www.google.com/recaptcha/api.js?onload=__ibRecaptchaReady&render=explicit&hl=${lang}`;
    s.async = true;
    s.defer = true;
    s.onerror = () => { clearTimeout(timer); loading = null; s.remove(); reject(new Error("blocked")); };
    document.head.appendChild(s);
  });
  return loading;
}

/** Resolves { token } once passed, { reason: "captcha" } on cancel, { reason: "captcha_unavailable" } if it cannot load. */
export function humanCheck(): Promise<HumanCheckResult> {
  if (!RECAPTCHA_SITE_KEY) return Promise.resolve({ token: "" }); // not configured (local builds)
  if (pending) return pending;
  const lang: "en" | "fr" = (document.documentElement.lang || "en").startsWith("fr") ? "fr" : "en";
  const tx = STRINGS[lang];
  const light = document.documentElement.dataset.theme === "light";
  const bg = light ? "#F4F2ED" : "#111214", ink = light ? "#111214" : "#F4F2ED", line = light ? "rgba(17,18,20,.24)" : "rgba(244,242,237,.24)";
  pending = new Promise((resolve) => {
    const dlg = document.createElement("dialog");
    dlg.className = "human-check";
    dlg.setAttribute("aria-labelledby", "hc-title");
    dlg.style.cssText = `max-width:min(92vw,380px);padding:24px;border:1px solid ${line};background:${bg};color:${ink};font:16px/1.45 Inter,system-ui,sans-serif;z-index:2147483647;`;
    const h = document.createElement("h2");
    h.id = "hc-title"; h.textContent = tx.title;
    h.style.cssText = "margin:0 0 6px;font:700 20px/1.2 'Space Grotesk',Inter,sans-serif";
    const p = document.createElement("p");
    p.textContent = tx.text; p.style.cssText = "margin:0 0 16px;font-size:15px";
    const widget = document.createElement("div");
    widget.id = "hc-widget"; widget.style.minHeight = "78px";
    const status = document.createElement("p");
    status.id = "hc-status"; status.setAttribute("role", "status"); status.style.cssText = "margin:12px 0 0;font-size:14px;min-height:1.4em";
    const cancel = document.createElement("button");
    cancel.type = "button"; cancel.id = "hc-cancel"; cancel.textContent = tx.cancel;
    cancel.style.cssText = `margin-top:12px;padding:10px 16px;min-height:44px;background:none;color:inherit;border:1px solid ${line};font:inherit;cursor:pointer`;
    dlg.append(h, p, widget, status, cancel);
    document.body.appendChild(dlg);
    let done = false;
    const finish = (r: HumanCheckResult) => {
      if (done) return;
      done = true; pending = null;
      try { dlg.close(); } catch { /* already closed */ }
      dlg.remove();
      resolve(r);
    };
    dlg.addEventListener("cancel", (e) => { e.preventDefault(); finish({ reason: "captcha" }); });
    cancel.addEventListener("click", () => finish({ reason: "captcha" }));
    try { dlg.showModal(); } catch { dlg.setAttribute("open", ""); }
    status.textContent = tx.loading;
    loadScript(lang).then((g) => {
      if (done) return;
      status.textContent = "";
      g.render(widget, {
        sitekey: RECAPTCHA_SITE_KEY,
        theme: light ? "light" : "dark",
        callback: (token: string) => finish({ token }),
        "expired-callback": () => { status.textContent = tx.expired; },
        "error-callback": () => { status.textContent = tx.error; },
      });
      setTimeout(() => (widget.querySelector("iframe") as HTMLIFrameElement | null)?.focus(), 300);
    }).catch(() => finish({ reason: "captcha_unavailable" }));
  });
  return pending;
}
