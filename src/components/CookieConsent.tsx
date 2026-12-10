
import { useState, useEffect, useRef, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Cookie, Shield, BarChart3, Megaphone, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteLink as Link } from "@/components/SiteLink";
import { loadMetaPixel } from "@/lib/meta-pixel";

interface CookiePreferences {
  necessary: boolean;
  analytics: boolean;
  marketing: boolean;
  functional: boolean;
}

interface ConsentRecord {
  preferences: CookiePreferences;
  timestamp: string;
  version: string;
}

const COOKIE_CONSENT_KEY = "innoviaburst_cookie_consent";
const CONSENT_VERSION = "1.0";

// Event for reopening cookie settings without page reload
const COOKIE_SETTINGS_EVENT = "open_cookie_settings";

/**
 * Custom toggle (less rounded + bigger + better spacing) instead of shadcn Switch.
 * Reason: shadcn switch is rounded-full by default and doesn't let you style the thumb easily from usage.
 * This keeps the change scoped to this component.
 */
function PreferenceToggle({
  id,
  checked,
  disabled,
  onChange,
  ariaLabel,
}: {
  id?: string;
  checked: boolean;
  disabled?: boolean;
  onChange?: (next: boolean) => void;
  ariaLabel: string;
}) {
  const isRTL =
    typeof document !== "undefined" &&
    document.documentElement.dir?.toLowerCase() === "rtl";

  const translateClass = checked
    ? isRTL
      ? "-translate-x-6"
      : "translate-x-6"
    : "translate-x-0";

  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => !disabled && onChange?.(!checked)}
      className={[
        // bigger hit area + "py-2" feel
        "relative inline-flex min-h-[35px] w-14 items-center justify-center p-2",
        // less-round than pill
        "rounded-xl border",
        // colors + transitions
        checked
          ? "bg-primary/15 border-primary/30"
          : "bg-muted/60 border-border",
        disabled ? "opacity-70 cursor-not-allowed" : "cursor-pointer",
        "shadow-sm transition-colors",
        // a11y focus
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background",
      ].join(" ")}
    >
      {/* track labels (subtle) */}

      {/* thumb */}
      <span
        className={[
          "absolute top-1 start-1 h-6 w-6",
          // less-rounded thumb
          "rounded-lg bg-background shadow",
          "transition-transform duration-200 ease-out",
          translateClass,
        ].join(" ")}
      />
    </button>
  );
}

type View = "hidden" | "banner" | "prefs";

export function CookieConsent() {
  const { t } = useTranslation();
  const [view, setView] = useState<View>("hidden");
  // Where the preferences panel was opened from: the banner's own "Manage"
  // button, or a control elsewhere on the page (footer "Cookie settings").
  const [openedFromBanner, setOpenedFromBanner] = useState(false);
  const [preferences, setPreferences] = useState<CookiePreferences>({
    necessary: true,
    analytics: false,
    marketing: false,
    functional: false,
  });

  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const manageRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  // First visit: show the banner. Returning visit: apply the stored choice.
  useEffect(() => {
    const stored = localStorage.getItem(COOKIE_CONSENT_KEY);
    if (!stored) {
      const timer = setTimeout(() => setView((v) => (v === "hidden" ? "banner" : v)), 500);
      return () => clearTimeout(timer);
    }
    try {
      const record: ConsentRecord = JSON.parse(stored);
      setPreferences(record.preferences);
      applyConsent(record.preferences);
    } catch {
      localStorage.removeItem(COOKIE_CONSENT_KEY);
      setView("banner");
    }
  }, []);

  // Reopen from the footer "Cookie settings" button. Registered on every mount,
  // whether or not a choice is stored yet, so it also works in the same page view
  // in which the banner was answered.
  useEffect(() => {
    const handleReopenSettings = () => {
      const active = document.activeElement;
      triggerRef.current = active instanceof HTMLElement && active !== document.body ? active : null;
      try {
        const stored = localStorage.getItem(COOKIE_CONSENT_KEY);
        if (stored) setPreferences((JSON.parse(stored) as ConsentRecord).preferences);
      } catch {
        /* keep the in-memory choice */
      }
      setOpenedFromBanner(false);
      setView("prefs");
    };
    window.addEventListener(COOKIE_SETTINGS_EVENT, handleReopenSettings);
    return () => window.removeEventListener(COOKIE_SETTINGS_EVENT, handleReopenSettings);
  }, []);

  const hasStoredChoice = () => {
    try {
      return !!localStorage.getItem(COOKIE_CONSENT_KEY);
    } catch {
      return false;
    }
  };

  /** Leave the preferences panel without saving, and give focus back. */
  const closePreferences = useCallback(() => {
    if (openedFromBanner || !hasStoredChoice()) {
      setView("banner");
      // The Manage button only exists again after the banner re-renders.
      requestAnimationFrame(() => manageRef.current?.focus());
    } else {
      setView("hidden");
      const trigger = triggerRef.current;
      requestAnimationFrame(() => trigger?.isConnected && trigger.focus());
    }
  }, [openedFromBanner]);

  // Preferences open: move focus into the panel, close on Escape.
  useEffect(() => {
    if (view !== "prefs") return;
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        closePreferences();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [view, closePreferences]);

  // Publish the banner height, so sticky bottom bars (.above-cookie-banner) sit
  // on top of the banner instead of underneath it.
  useEffect(() => {
    const root = document.documentElement;
    const el = rootRef.current;
    if (view !== "banner" || !el) {
      root.style.removeProperty("--cookie-banner-h");
      return;
    }
    const publish = () => root.style.setProperty("--cookie-banner-h", `${Math.ceil(el.getBoundingClientRect().height)}px`);
    publish();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(publish) : null;
    ro?.observe(el);
    window.addEventListener("resize", publish);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", publish);
      root.style.removeProperty("--cookie-banner-h");
    };
  }, [view]);

  const applyConsent = (prefs: CookiePreferences) => {
    // Deny-by-default: the Meta Pixel loads ONLY with marketing consent, and
    // never before this point (no connect.facebook.net / facebook.com/tr until
    // here). Idempotent across reloads/navigation.
    if (prefs.marketing) loadMetaPixel();
    // No analytics vendor is wired yet. Add its loader here behind prefs.analytics.
    window.dispatchEvent(new CustomEvent("cookie_consent", { detail: prefs }));
  };

  const saveConsent = (prefs: CookiePreferences) => {
    const record: ConsentRecord = {
      preferences: prefs,
      timestamp: new Date().toISOString(),
      version: CONSENT_VERSION,
    };
    localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(record));
    setPreferences(prefs);
    applyConsent(prefs);
    const wasPrefs = view === "prefs";
    setView("hidden");
    if (wasPrefs) {
      const trigger = triggerRef.current;
      requestAnimationFrame(() => trigger?.isConnected && trigger.focus());
    }
  };

  const handleAcceptAll = () => saveConsent({ necessary: true, analytics: true, marketing: true, functional: true });
  const handleRejectNonEssential = () => saveConsent({ necessary: true, analytics: false, marketing: false, functional: false });
  const handleConfirmChoices = () => saveConsent(preferences);

  if (view === "hidden") return null;
  const showPreferences = view === "prefs";

  const groups = [
    { key: "essential" as const, Icon: Shield, locked: true },
    { key: "functional" as const, Icon: Settings2 },
    { key: "analytics" as const, Icon: BarChart3 },
    { key: "marketing" as const, Icon: Megaphone },
  ];

  return (
    <div
      ref={rootRef}
      data-cookie-banner
      className="fixed inset-x-0 bottom-0 z-[100] animate-fade-in"
      role="dialog"
      aria-labelledby="cookie-banner-title"
      aria-describedby="cookie-banner-desc"
    >
      {/* Full-width shell: hairline on top, page surface, no shadow (V2) */}
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`w-full border-t border-input bg-background focus:outline-none ${
          showPreferences ? "flex max-h-[min(85dvh,calc(100dvh-1rem))] flex-col" : "max-h-[100dvh] overflow-y-auto"
        }`}
      >
        <div className={`w-full px-4 sm:px-6 lg:px-8 ${showPreferences ? "min-h-0 flex-1 overflow-y-auto py-4" : "py-2 md:py-4"}`}>
          {/* Main banner. Phones get one compact bar: a single line of copy and
              the three choices on one row. */}
          {/* Side by side only from xl: below that the (longer) French labels squeezed the copy, into a
              78px column on a landscape phone and to about 233px at 1024 (Linux font metrics). */}
          <div className="flex flex-col gap-2 md:gap-3 xl:flex-row xl:items-start xl:justify-between xl:gap-5">
            <div className="flex min-w-0 items-start gap-4">
              <div className="hidden shrink-0 border border-input p-3 md:block" aria-hidden="true">
                <Cookie className="h-6 w-6 text-foreground" />
              </div>

              <div className="min-w-0 flex-1 md:space-y-2">
                <h2
                  id="cookie-banner-title"
                  className={`text-lg font-bold text-foreground ${showPreferences ? "" : "sr-only md:not-sr-only"}`}
                >
                  {showPreferences ? t("cookies.preferencesTitle") : t("cookies.bannerTitle")}
                </h2>
                <p id="cookie-banner-desc" className="text-xs leading-snug text-muted-foreground md:text-sm">
                  <span className={showPreferences ? "" : "md:hidden"}>{t("cookies.bannerShort")}</span>
                  <span className={showPreferences ? "hidden" : "hidden md:inline"}>{t("cookies.bannerDesc")}</span>{" "}
                  <Link to="/cookies" className="font-medium text-accent-strong hover:underline">
                    {t("cookies.readPolicy")}
                  </Link>
                </p>
              </div>
            </div>

            {/* Three choices of equal weight */}
            {!showPreferences && (
              <div className="flex w-full flex-row flex-wrap gap-2 md:gap-3 xl:w-auto xl:shrink-0 xl:flex-nowrap">
                <Button variant="hero" size="default" onClick={handleAcceptAll} className="min-h-[44px] flex-1 whitespace-nowrap xl:flex-none px-3 text-sm md:px-4">
                  {t("cookies.actions.acceptAll")}
                </Button>
                <Button variant="outline" size="default" onClick={handleRejectNonEssential} className="min-h-[44px] flex-1 whitespace-nowrap xl:flex-none px-3 text-sm md:px-4">
                  <span className="md:hidden">{t("cookies.actions.rejectShort")}</span>
                  <span className="hidden md:inline">{t("cookies.actions.reject")}</span>
                </Button>
                <Button
                  ref={manageRef}
                  variant="ghost"
                  size="default"
                  onClick={() => {
                    triggerRef.current = manageRef.current;
                    setOpenedFromBanner(true);
                    setView("prefs");
                  }}
                  aria-label={t("cookies.actions.manage")}
                  className="min-h-[44px] min-w-[44px] gap-2 whitespace-nowrap px-3 md:flex-1 md:px-4 xl:flex-none"
                >
                  <Settings2 className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden md:inline">{t("cookies.actions.manage")}</span>
                </Button>
              </div>
            )}
          </div>

          {/* Preferences list. Scrolls inside the panel, the actions below stay put. */}
          {showPreferences && (
            <div className="mt-4 space-y-3 border-t border-border pt-4">
              {groups.map(({ key, Icon, locked }) => (
                <div key={key} className="flex items-start justify-between gap-4 border border-border bg-muted/20 p-3 sm:p-4">
                  <div className="flex items-start gap-3">
                    <div className="shrink-0 border border-border p-2" aria-hidden="true">
                      <Icon className="h-4 w-4 text-foreground" />
                    </div>
                    <div>
                      {locked ? (
                        <p className="text-sm font-semibold text-foreground">{t(`cookies.groups.${key}.title`)}</p>
                      ) : (
                        <label htmlFor={`${key}-toggle`} className="cursor-pointer text-sm font-semibold text-foreground">
                          {t(`cookies.groups.${key}.title`)}
                        </label>
                      )}
                      <p className="mt-1 text-xs text-muted-foreground">{t(`cookies.groups.${key}.desc`)}</p>
                    </div>
                  </div>
                  <div className="shrink-0">
                    {locked ? (
                      <PreferenceToggle checked disabled ariaLabel={t(`cookies.groups.${key}.aria`)} />
                    ) : (
                      <PreferenceToggle
                        id={`${key}-toggle`}
                        checked={preferences[key]}
                        onChange={(next) => setPreferences((p) => ({ ...p, [key]: next }))}
                        ariaLabel={t(`cookies.groups.${key}.aria`)}
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Action row: outside the scrolling area, so "Confirm my choices" and
            "Back" are on screen at every phone height without scrolling. */}
        {showPreferences && (
          <div className="flex shrink-0 gap-3 border-t border-border bg-background px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 lg:px-8">
            <Button variant="hero" size="default" onClick={handleConfirmChoices} className="min-h-[44px] flex-1">
              {t("cookies.actions.confirm")}
            </Button>
            <Button variant="ghost" size="default" onClick={closePreferences} className="min-h-[44px]">
              {t("cookies.actions.back")}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

// Export function to open cookie settings from footer (no reload)
export function openCookieSettings() {
  window.dispatchEvent(new CustomEvent("open_cookie_settings"));
}

// Hook to check consent status
export function useCookieConsent() {
  const [consent, setConsent] = useState<CookiePreferences | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem(COOKIE_CONSENT_KEY);
    if (stored) {
      try {
        const record: ConsentRecord = JSON.parse(stored);
        setConsent(record.preferences);
      } catch {
        setConsent(null);
      }
    }

    const handleConsent = (e: CustomEvent<CookiePreferences>) => {
      setConsent(e.detail);
    };

    window.addEventListener("cookie_consent", handleConsent as EventListener);
    return () =>
      window.removeEventListener(
        "cookie_consent",
        handleConsent as EventListener
      );
  }, []);

  return consent;
}
