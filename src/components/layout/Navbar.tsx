import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, ArrowUpRight } from "lucide-react";
import { useLocation } from "react-router-dom";
import { SiteLink as Link } from "@/components/SiteLink";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BurstWordmark } from "@/components/layout/BurstWordmark";

interface NavChild {
  labelKey: string;
  href: string;
  /** Mono code shown before the label in the dropdown (C.01 pathways, S.01 fixed-scope offers). */
  code?: string;
  /** First item of a group in the Services dropdown: a group label is shown above it. */
  groupKey?: string;
}

interface NavItem {
  labelKey: string;
  /** Leaf link. Mutually exclusive with `children`. */
  href?: string;
  /** Renders a dropdown instead of a leaf link. */
  children?: NavChild[];
}

/**
 * Same items, same order as the V2 header (labs/v2/partials/header.html):
 * Work, Capabilities, Services (dropdown), Lab, About, Contact. Work,
 * Capabilities, Lab, About and Contact are V2 documents, so <SiteLink> loads
 * them as real pages; the Services children are pages of this React app.
 */
// Services, as on the V2 header: the four pathways by need (sections of the Capabilities page), then the
// fixed-scope offers. The Automations template library moved to the footer: it is a resource, not a service.
const serviceLinks: NavChild[] = [
  { labelKey: "nav.pathConsulting", href: "/capabilities#consulting", code: "C.01", groupKey: "nav.byNeed" },
  { labelKey: "nav.pathWeb", href: "/capabilities#web", code: "C.02" },
  { labelKey: "nav.pathMobile", href: "/capabilities#mobile", code: "C.03" },
  { labelKey: "nav.pathIntegration", href: "/capabilities#integration", code: "C.04" },
  { labelKey: "nav.aiOpsSprint", href: "/ai-ops-sprint", code: "S.01", groupKey: "nav.fixedScope" },
  { labelKey: "nav.automationBuild", href: "/automation-build", code: "S.02" },
  { labelKey: "nav.mvpLaunch", href: "/mvp-launch", code: "S.03" },
  { labelKey: "nav.training", href: "/training", code: "S.04" },
  { labelKey: "nav.technicalAudit", href: "/technical-audit", code: "E.01", groupKey: "nav.engagements" },
  { labelKey: "nav.automationIntegration", href: "/automation-integration", code: "E.02" },
  { labelKey: "nav.partners", href: "/partners", code: "E.03" },
];

const navItems: NavItem[] = [
  { labelKey: "nav.work", href: "/works" },
  { labelKey: "nav.capabilities", href: "/capabilities" },
  { labelKey: "nav.services", children: serviceLinks },
  { labelKey: "nav.lab", href: "/lab" },
  { labelKey: "nav.about", href: "/about" },
  { labelKey: "nav.contact", href: "/contact" },
];

/** The five top-level destinations, numbered 01 to 05 in the mobile sheet as on V2. */
const primaryLinks: NavChild[] = navItems
  .filter((item) => item.href)
  .map((item) => ({ labelKey: item.labelKey, href: item.href! }));

/** Browser-bar colour per theme, the same values as the V2 pages (labs/v2/src/chrome.js). */
const THEME_COLOR = { dark: "#101114", light: "#f3f1eb" } as const;
type Theme = keyof typeof THEME_COLOR;

/** Theme shared with the V2 pages: data-theme on <html>, persisted as ib-theme. */
function applyTheme(next: Theme) {
  const root = document.documentElement;
  root.dataset.theme = next;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[next]);
  try { localStorage.setItem("ib-theme", next); } catch { /* storage blocked */ }
}

interface NavbarProps {
  /**
   * Kept so pages can go on passing their booking handler. The header itself no
   * longer carries a filled CTA (the V2 header has none either, and each page
   * hero owns the one primary action), so this is currently unused here.
   */
  onBookingClick?: () => void;
}

export function Navbar(_props: NavbarProps = {}) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  // read after mount: the inline head script set data-theme before React, and the server render cannot know it
  const [theme, setTheme] = useState<Theme>("dark");
  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === "light" ? "light" : "dark");
  }, []);
  const toggleTheme = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    applyTheme(next);
    setTheme(next);
  };
  const location = useLocation();
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 8);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Focus trap and ESC key for mobile menu
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
        menuButtonRef.current?.focus();
        return;
      }

      // Focus trap
      if (e.key === "Tab" && mobileMenuRef.current) {
        // The loop covers the whole header (logo, language, theme, Close) and the
        // sheet, so the Close control is reachable with Tab in both directions.
        const scope = headerRef.current ?? mobileMenuRef.current;
        const focusable = Array.from(
          scope.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')
        ).filter((el) => el.getClientRects().length > 0);
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (!focusable.includes(document.activeElement as HTMLElement)) {
          e.preventDefault();
          first?.focus();
          return;
        }

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    // Focus first menu item when opened
    setTimeout(() => {
      const firstLink = mobileMenuRef.current?.querySelector<HTMLElement>('a, button');
      firstLink?.focus();
    }, 100);

    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  // While the sheet is open: lock page scroll and flag <html>, so fixed bars
  // (cookie banner, sticky CTAs) can step aside instead of covering the menu.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("menu-open", isOpen);
    return () => root.classList.remove("menu-open");
  }, [isOpen]);

  // Close mobile menu on route change
  useEffect(() => {
    setIsOpen(false);
  }, [location]);

  // Close mobile menu on outside click/touch
  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideClick = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      // Check if click is outside menu and menu button
      if (
        mobileMenuRef.current &&
        !mobileMenuRef.current.contains(target) &&
        menuButtonRef.current &&
        !menuButtonRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    };

    // Use both mousedown and touchstart for iOS + desktop compatibility
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
    };
  }, [isOpen]);

  const isActive = (href: string) => {
    if (href.includes('#')) return false;
    return location.pathname === href;
  };

  // A dropdown reads as active when the current route is one of its children.
  const isGroupActive = (item: NavItem) =>
    !!item.children?.some((child) => isActive(child.href));

  // V2 style: no tint, a vermilion underline marks the current page.
  const desktopItemClasses = (active: boolean) =>
    `py-1.5 text-sm font-medium transition-colors flex items-center gap-1.5 border-b focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
      active ? "text-foreground border-primary" : "text-foreground/85 border-transparent hover:text-foreground hover:border-primary"
    }`;

  const squareButton =
    "grid h-11 w-11 shrink-0 place-items-center border border-input text-foreground transition-colors hover:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:h-10 lg:w-10";

  return (
    <header
      ref={headerRef}
      // Same header as the studio pages (labs/v2 .site-header): 60px under 768,
      // 72px from 768 up, the studio gutter instead of a centred container,
      // transparent until the page scrolls.
      className={`site-header fixed top-0 left-0 right-0 z-[90] ${isScrolled ? "is-scrolled" : ""} ${isOpen ? "is-open" : ""}`}
    >
      <nav className="site-gutter" aria-label={t("nav.primaryLabel", "Primary")}>
        <div className="flex items-center gap-3 h-[60px] md:h-[72px] md:gap-8">
          {/* Logo */}
          <Link
            to="/"
            aria-label={t("nav.homeLabel", "InnoviaBurst, home")}
            className="flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <BurstWordmark />
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden lg:flex items-center gap-8 ml-auto">
            {navItems.map((item) => {
              // Grouped item -> dropdown. Radix DropdownMenu gives us the full
              // keyboard contract for free: Enter/Space/ArrowDown to open,
              // arrows to move, Escape to close, focus returned to the trigger.
              if (item.children) {
                const active = isGroupActive(item);
                return (
                  // modal={false}: this is navigation, not a dialog. The default
                  // (modal) locks body scroll and marks the rest of the page
                  // aria-hidden while open, which hides the nav from AT users.
                  <DropdownMenu key={item.labelKey} modal={false}>
                    <DropdownMenuTrigger className={`${desktopItemClasses(active)} group data-[state=open]:border-primary`}>
                      {t(item.labelKey)}
                      <ChevronDown
                        className="w-3.5 h-3.5 transition-transform duration-200 group-data-[state=open]:rotate-180"
                        aria-hidden="true"
                      />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" sideOffset={14} className="min-w-[14.5rem] border-input bg-background p-0 py-1.5 shadow-none">
                      {item.children.map((child) => {
                        const childActive = isActive(child.href);
                        return [
                          child.groupKey && (
                            <p
                              key={child.groupKey}
                              className="mx-4 mb-1 mt-2.5 border-input font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground [&:not(:first-child)]:border-t [&:not(:first-child)]:pt-3"
                            >
                              {t(child.groupKey)}
                            </p>
                          ),
                          <DropdownMenuItem key={child.href} asChild>
                            <Link
                              to={child.href}
                              aria-current={childActive ? "page" : undefined}
                              className={`flex w-full cursor-pointer items-baseline gap-3 px-4 py-2.5 text-sm font-medium ${
                                childActive ? "text-accent-strong" : "text-foreground"
                              }`}
                            >
                              <span className="font-mono text-[11px] font-medium tracking-[0.06em] text-muted-foreground" aria-hidden="true">
                                {child.code}
                              </span>
                              {t(child.labelKey)}
                            </Link>
                          </DropdownMenuItem>,
                        ];
                      })}
                    </DropdownMenuContent>
                  </DropdownMenu>
                );
              }

              const href = item.href!;
              const active = isActive(href);
              return (
                <Link
                  key={href}
                  to={href}
                  aria-current={active ? "page" : undefined}
                  className={desktopItemClasses(active)}
                >
                  {t(item.labelKey)}
                </Link>
              );
            })}
          </div>

          {/* Language + theme, as in the V2 header. No CTA button up here. */}
          <LanguageSwitcher className="ml-auto lg:ml-0" />
          <button
            type="button"
            onClick={toggleTheme}
            // same contract as the V2 toggle: pressed = light theme on, and the label says what a press does
            aria-pressed={theme === "light"}
            aria-label={theme === "dark" ? t("nav.toLight", "Switch to light theme") : t("nav.toDark", "Switch to dark theme")}
            className={squareButton}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="square">
              <circle cx="12" cy="12" r="4.2" />
              <path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
            </svg>
          </button>

          {/* Mobile Menu Button */}
          <button
            ref={menuButtonRef}
            className="menu-bars h-11 w-11 shrink-0 text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
            onClick={() => setIsOpen(!isOpen)}
            aria-label={isOpen ? t("nav.closeMenu", "Close menu") : t("nav.openMenu", "Open menu")}
            aria-expanded={isOpen}
            aria-controls="mobile-menu"
          >
            <span aria-hidden="true" /><span aria-hidden="true" /><span aria-hidden="true" />
          </button>
        </div>

        {/* Mobile sheet: full height under the header, as the V2 menu sheet */}
        {isOpen && (
          <div
            ref={mobileMenuRef}
            id="mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label={t("nav.menuLabel", "Navigation menu")}
            className="lg:hidden fixed inset-x-0 top-[60px] md:top-[72px] bottom-0 z-50 overflow-y-auto bg-background animate-fade-in"
          >
            <div className="site-gutter flex min-h-full flex-col pt-6 pb-8 md:pt-12 md:pb-16">
              <div className="grid">
                {primaryLinks.map((link, i) => {
                  const active = isActive(link.href);
                  return (
                    <Link
                      key={link.href}
                      to={link.href}
                      onClick={() => setIsOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-baseline gap-3.5 border-b border-border py-4 font-display text-[clamp(2rem,8vw,3rem)] font-bold leading-none tracking-[-0.035em] focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        active ? "text-accent-strong" : "text-foreground"
                      }`}
                    >
                      <span className="font-mono text-xs font-medium tracking-normal text-accent-strong" aria-hidden="true">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      {t(link.labelKey)}
                    </Link>
                  );
                })}
              </div>

              <div className="mt-8">
                <p className="eyebrow mb-1">{t("nav.services")}</p>
                <div className="flex flex-wrap gap-x-6">
                  {serviceLinks.map((link) => (
                    <Link
                      key={link.href}
                      to={link.href}
                      onClick={() => setIsOpen(false)}
                      aria-current={isActive(link.href) ? "page" : undefined}
                      className="inline-flex min-h-[44px] items-center text-base font-medium text-foreground underline decoration-input underline-offset-[5px] focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {t(link.labelKey)}
                    </Link>
                  ))}
                </div>
              </div>

              <Button variant="hero" size="lg" asChild className="mt-8 min-h-[48px] self-start">
                <Link to="/contact" onClick={() => setIsOpen(false)}>
                  {t("nav.startProject")}
                  <ArrowUpRight className="ml-2 h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}
