import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SiteLink as Link } from "@/components/SiteLink";
import { BurstWordmark } from "@/components/layout/BurstWordmark";
import { Button } from "@/components/ui/button";
import { openCookieSettings } from "@/components/CookieConsent";
import { NewsletterForm } from "@/components/NewsletterForm";
import { BookingModal } from "@/components/BookingModal";
import { ORG_FACTS, hasAddress, hasSecondaryAddress } from "@/seo/org-facts";

interface FooterLink {
  labelKey: string;
  href: string;
}

/**
 * Three compact columns under the closing block. The first mirrors the V2 footer
 * nav (labs/v2/partials/footer.html) and adds the Sabboura case study; those
 * targets are V2 documents, which <SiteLink> loads as real pages.
 */
const studioLinks: FooterLink[] = [
  { labelKey: "footer.links.work", href: "/works" },
  { labelKey: "footer.links.sabboura", href: "/work/sabboura" },
  { labelKey: "nav.capabilities", href: "/capabilities" },
  { labelKey: "nav.lab", href: "/lab" },
  { labelKey: "footer.links.about", href: "/about" },
  { labelKey: "footer.links.contact", href: "/contact" },
];

const serviceLinks: FooterLink[] = [
  { labelKey: "footer.links.offers", href: "/capabilities#offers" },
  { labelKey: "footer.links.automationIntegration", href: "/automation-integration" },
  { labelKey: "footer.links.automations", href: "/automations" },
  { labelKey: "footer.links.mvp", href: "/mvp-launch" },
  { labelKey: "footer.links.technicalAudit", href: "/technical-audit" },
  { labelKey: "footer.links.partners", href: "/partners" },
  { labelKey: "footer.links.training", href: "/training" },
  { labelKey: "footer.links.industries", href: "/industries" },
  { labelKey: "footer.links.resources", href: "/resources" },
];

const legalLinks: FooterLink[] = [
  { labelKey: "footer.links.trust", href: "/trust" },
  { labelKey: "footer.links.subprocessors", href: "/subprocessors" },
  { labelKey: "footer.links.privacy", href: "/privacy" },
  { labelKey: "footer.links.cookies", href: "/cookies" },
  { labelKey: "footer.links.terms", href: "/terms" },
];

const LINKEDIN_URL = "https://www.linkedin.com/company/innoviaburst/";
const INSTAGRAM_URL = "https://www.instagram.com/innoviaburst/";
const EMAIL = "contact@innoviaburst.com";

const linkClasses =
  "inline-flex min-h-[44px] items-center text-sm text-foreground transition-colors hover:text-accent-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:min-h-0 lg:py-[5px]";

function FooterColumn({ title, links, children }: { title: string; links: FooterLink[]; children?: React.ReactNode }) {
  const { t } = useTranslation();
  return (
    <nav aria-label={title}>
      <h3 className="eyebrow mb-2 lg:mb-3">{title}</h3>
      <ul>
        {links.map((link) => (
          <li key={link.href}>
            <Link to={link.href} className={linkClasses}>
              {t(link.labelKey)}
            </Link>
          </li>
        ))}
        {children}
      </ul>
    </nav>
  );
}

interface FooterProps {
  /**
   * Opens the page's own booking modal. Optional: when a page mounts none, the
   * footer opens its own, so "Book a 15-min call" works on every page and never
   * falls back to a link.
   */
  onBookingClick?: () => void;
}

export function Footer({ onBookingClick }: FooterProps = {}) {
  const { t } = useTranslation();
  const [ownBookingOpen, setOwnBookingOpen] = useState(false);

  const handleBookClick = () => {
    window.dispatchEvent(
      new CustomEvent("analytics", { detail: { event: "cta_click", location: "footer" } })
    );
    if (onBookingClick) onBookingClick();
    else setOwnBookingOpen(true);
  };

  const currentYear = new Date().getFullYear();

  const registeredOffice = [
    ORG_FACTS.address.streetAddress,
    ORG_FACTS.address.addressLocality,
    ORG_FACTS.address.addressRegion,
    ORG_FACTS.address.postalCode,
    ORG_FACTS.address.addressCountry,
  ]
    .filter(Boolean)
    .join(", ");

  const secondOffice = hasSecondaryAddress()
    ? [
        ORG_FACTS.secondaryAddress!.streetAddress,
        ORG_FACTS.secondaryAddress!.addressLocality,
        ORG_FACTS.secondaryAddress!.addressCountry,
      ]
        .filter(Boolean)
        .join(", ")
    : "";

  return (
    // Same register as the V2 footer: page colour, a hairline on top, the closing
    // question, then mono-labelled link columns and the legal line.
    <footer className="border-t border-border bg-background pb-24 text-foreground lg:pb-10" aria-labelledby="footer-title">
      {/* pb-24 on phones leaves room for the sticky CTA bars */}
      <div className="container mx-auto px-4 lg:px-6">
        {/* Closing block */}
        <div className="flex flex-col gap-6 py-10 xl:flex-row xl:flex-wrap xl:items-end xl:justify-between xl:gap-x-12 lg:py-12">
          <div className="min-w-0">
            <p className="eyebrow mb-4">
              <b>{t("footer.closing.kicker")}</b>
              <span>{t("footer.closing.label")}</span>
            </p>
            <h2
              id="footer-title"
              className="font-display text-[clamp(2.6rem,1rem+5.4vw,5.5rem)] font-bold leading-[0.9] tracking-[-0.05em] text-foreground text-balance"
            >
              {t("footer.closing.title")}
              <span className="text-primary">{t("footer.closing.mark")}</span>
            </h2>
          </div>

          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-x-6 gap-y-3 xl:justify-end xl:pb-2">
            <Button variant="hero" size="lg" asChild className="min-h-[48px]">
              <Link to="/contact">
                {t("footer.closing.cta")}
                <ArrowUpRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <button type="button" onClick={handleBookClick} className="link-rule inline-flex min-h-[44px] items-center text-sm font-semibold">
              {t("footer.booking.cta")}
            </button>
            <a href={`mailto:${EMAIL}`} className="link-rule inline-flex min-h-[44px] max-w-full items-center break-all text-sm font-semibold">
              {EMAIL}
            </a>
          </div>
        </div>

        {/* Link columns + newsletter */}
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 border-t border-input py-8 lg:grid-cols-[1fr_1fr_1fr_1.35fr] lg:gap-x-12">
          <FooterColumn title={t("footer.studio")} links={studioLinks} />
          <FooterColumn title={t("footer.services")} links={serviceLinks} />
          <FooterColumn title={t("footer.legal")} links={legalLinks}>
            <li>
              <button type="button" onClick={openCookieSettings} className={linkClasses}>
                {t("footer.cookieSettings")}
              </button>
            </li>
          </FooterColumn>

          <div className="col-span-2 lg:col-span-1">
            <NewsletterForm
              placement="footer"
              shortConsent
              headline={t("newsletter.default.footer.headline")}
              description={t("newsletter.default.footer.description")}
              buttonText={t("newsletter.cta.subscribe")}
            />
          </div>
        </div>

        {/* Identity row: wordmark, positioning, location, social */}
        <div className="flex flex-wrap items-baseline gap-x-8 gap-y-2 border-t border-border pt-5 font-mono text-xs text-muted-foreground">
          <BurstWordmark className="!h-7 self-center" />
          <span className="text-foreground">{t("footer.positioning")}</span>
          <span>{t("footer.location")}</span>
          <span className="flex gap-5 lg:ml-auto">
            <a href={LINKEDIN_URL} target="_blank" rel="noopener" className="inline-flex min-h-[44px] items-center text-foreground hover:text-accent-strong lg:min-h-0">
              {t("footer.social.linkedin")} <span aria-hidden="true">&nbsp;↗</span>
            </a>
            <a href={INSTAGRAM_URL} target="_blank" rel="noopener" className="inline-flex min-h-[44px] items-center text-foreground hover:text-accent-strong lg:min-h-0">
              {t("footer.social.instagram")} <span aria-hidden="true">&nbsp;↗</span>
            </a>
          </span>
        </div>

        {/* Company disclosure, driven by src/seo/org-facts.ts so it stays consistent
            with the Organization schema. Nothing is shown for a field left unset. */}
        <p className="mt-3 font-mono text-xs leading-relaxed text-muted-foreground">
          {ORG_FACTS.legalName ? (
            <>
              {ORG_FACTS.legalName}
              {ORG_FACTS.taxId ? ` · ${t("footer.companyNo")} ${ORG_FACTS.taxId}` : ""}
              {hasAddress() ? ` · ${t("footer.registeredOffice")}: ${registeredOffice}` : ""}
              {secondOffice ? ` · ${t("footer.alsoAt")}: ${secondOffice}` : ""}
              {" · "}
            </>
          ) : null}
          {t("footer.bottom.copyright", { year: currentYear })}
        </p>
      </div>

      {!onBookingClick && (
        <BookingModal isOpen={ownBookingOpen} onClose={() => setOwnBookingOpen(false)} />
      )}
    </footer>
  );
}
