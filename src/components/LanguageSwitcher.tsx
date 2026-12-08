import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import { DEFAULT_LOCALE, isLocale, localizedPath, type Locale } from "@/lib/i18n-routing";

const LABELS: Record<Locale, { label: string; full: string }> = {
  en: { label: "EN", full: "English" },
  fr: { label: "FR", full: "Français" },
};

/**
 * Language toggle, identical to the V2 header's `.lang` link: one square mono
 * button that names the OTHER language and goes to the same page under its
 * locale prefix.
 *
 * The active locale is the router basename, and switching crosses basenames, so
 * this is a plain <a>: a full navigation that loads the pre-rendered /fr (or
 * /en) page with the right <html lang>. It works without JS and is crawlable.
 */
export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { t, i18n } = useTranslation();
  const location = useLocation();

  const langSeg = (i18n.language || DEFAULT_LOCALE).slice(0, 2);
  const current: Locale = isLocale(langSeg) ? langSeg : DEFAULT_LOCALE;
  const other: Locale = current === "en" ? "fr" : "en";

  // useLocation().pathname is basename-stripped (e.g. "/automations").
  const flatPath = location.pathname || "/";
  const href = `${localizedPath(other, flatPath)}${location.search || ""}${location.hash || ""}`;

  // Remember an explicit language choice so a later visit to "/" resolves to it:
  // the cookie is read server-side (nginx locale-negotiation map), the
  // localStorage key by the inline script of the pre-rendered root shell
  // (pages/root/redirect-script.ts). This only RECORDS the choice. Nothing here
  // redirects on load; the switch is a real <a> and still works without JS.
  const remember = () => {
    document.cookie = `locale=${other}; path=/; max-age=31536000; samesite=Lax`;
    try {
      window.localStorage.setItem("lang", other);
    } catch {
      // Storage can be unavailable (private mode). The cookie already covers it.
    }
  };

  return (
    <a
      href={href}
      hrefLang={other}
      lang={other}
      onClick={remember}
      // The accessible name starts with the visible label ("FR"), then says what it does.
      aria-label={`${LABELS[other].label}, ${t("languageSwitcher.switchTo", { lang: LABELS[other].full })}`}
      className={`grid h-11 w-11 shrink-0 place-items-center border border-input font-mono text-xs font-medium tracking-[0.06em] text-foreground no-underline transition-colors hover:border-primary hover:text-accent-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:h-10 lg:w-10 ${className}`}
    >
      {LABELS[other].label}
    </a>
  );
}
