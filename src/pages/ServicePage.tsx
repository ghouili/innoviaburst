import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { SiteLink as Link } from "@/components/SiteLink";
import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronDown, ClipboardCheck, Check, Lock, Search, ShieldCheck, Scale, Wrench, Rocket, FileText, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { SeoHead, buildAlternates, siteUrl } from "@/components/SeoHead";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { CookieConsent } from "@/components/CookieConsent";
import { BookingModal } from "@/components/BookingModal";
import { SkipLink } from "@/components/SkipLink";
import { Button } from "@/components/ui/button";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { OfferComparisonCard, type ScopeItem } from "@/components/offer/OfferComparisonCard";
import { FeatureRow } from "@/components/offer/FeatureRow";
import { breadcrumbJsonLd, faqJsonLd, howToJsonLd, orgJsonLd, serviceJsonLd, websiteJsonLd } from "@/seo/jsonld";

/**
 * Service pages that are not priced, fixed-scope offers: agency partnerships,
 * technical audits and the automation & integration hub.
 *
 * OfferPage cannot host them: it is keyed on the priced OFFERS table and renders
 * offer-only blocks (timeline rail, billing in EUR, "fixed scope in 48 hours",
 * weekly demos) that are commitments made for those offers only. This template
 * reuses the same building blocks (hero, comparison card, section headers, step
 * row, FAQ rows, final CTA) and renders only what `servicePages.<slug>` supplies.
 *
 * The one primary action goes to the existing contact form, with a goal the form
 * already understands (labs/v2/src/contact.js); the secondary one is the site-wide
 * "Request a 15-min call" modal.
 */

export type ServiceSlug = "partners" | "technical-audit" | "automation-integration";

/** Contact-form goal preselected by the primary CTA (must be one of the form's data-key values). */
const CONTACT_GOALS: Record<ServiceSlug, string> = {
  partners: "other",
  "technical-audit": "consulting",
  "automation-integration": "integrate",
};

/** schema.org serviceType: each page names only what it is. */
const SERVICE_TYPES: Record<ServiceSlug, string[]> = {
  partners: ["White-label software development", "Outsourced development for agencies"],
  "technical-audit": ["Technical audit", "Code audit", "Software architecture review"],
  "automation-integration": ["Systems integration", "API integration", "Workflow automation"],
};

const TRUST_ICONS: LucideIcon[] = [ShieldCheck, Scale, Lock];
const STEP_ICONS: LucideIcon[] = [Search, FileText, Wrench, Users, Rocket];

interface Step { title: string; body: string }
interface Faq { q: string; a: string }
interface Route { need: string; name: string; meta: string; href: string; cta: string }

interface ServiceContent {
  seoTitle: string;
  seoDescription: string;
  name: string;
  eyebrow: string;
  h1: string;
  subheading: string;
  intro: string;
  trust: string[];
  ctaPrimary: string;
  scope: { included: ScopeItem[]; excluded: ScopeItem[]; excludedIntro?: string };
  overview: { label: string; title: string; body: string[] };
  audience?: { label: string; title: string; items: string[]; note?: string };
  capabilities?: { label: string; title: string; items: string[] };
  routes?: { label: string; title: string; intro: string; items: Route[]; note: string };
  tools?: { label: string; title: string; body: string };
  process: { label: string; title: string; steps: Step[] };
  inputs?: { label: string; title: string; items: string[] };
  related?: { label: string; title: string; body: string; linkLabel: string; href: string };
  faq: { label: string; title: string; items: Faq[] };
  finalCta: { title: string; body: string };
}

const isExternal = (href: string) => /^https?:\/\//.test(href);

export default function ServicePage({ slug }: { slug: ServiceSlug }) {
  const { t } = useTranslation();
  const [bookingOpen, setBookingOpen] = useState(false);

  const c = t(`servicePages.${slug}`, { returnObjects: true }) as ServiceContent;
  const path = `/${slug}`;
  const contactHref = `/contact?goal=${CONTACT_GOALS[slug]}`;

  const jsonLd = useMemo(
    () => [
      orgJsonLd(),
      websiteJsonLd(),
      breadcrumbJsonLd([
        { name: "Home", url: siteUrl },
        { name: "Capabilities", url: `${siteUrl}/capabilities` },
        { name: c.name, url: `${siteUrl}${path}` },
      ]),
      serviceJsonLd({
        name: c.name,
        description: c.intro,
        url: `${siteUrl}${path}`,
        serviceType: SERVICE_TYPES[slug],
      }),
      // Every Q&A below is rendered visibly in the FAQ section (answers stay in the DOM).
      faqJsonLd(c.faq.items.map((f) => ({ question: f.q, answer: f.a }))),
      howToJsonLd({
        name: c.process.title,
        description: c.intro,
        steps: c.process.steps.map((s) => ({ name: s.title, text: s.body })),
      }),
    ],
    [c, path, slug]
  );

  let sectionCount = 0;
  const nextIndex = () => String(++sectionCount).padStart(2, "0");

  const primaryCta = (extra = "") => (
    <Button asChild variant="hero" size="lg" className={`w-full sm:w-auto min-h-[48px] sm:min-h-[52px] text-sm sm:text-base px-5 sm:px-8 ${extra}`}>
      <Link to={contactHref}>
        {c.ctaPrimary}
        <ArrowRight className="w-4 h-4 ml-2" aria-hidden="true" />
      </Link>
    </Button>
  );

  const bookingCta = (
    <Button variant="hero-outline" size="lg" onClick={() => setBookingOpen(true)} className="w-full sm:w-auto min-h-[48px] sm:min-h-[52px] text-sm sm:text-base px-5 sm:px-8">
      {t("offerPage.ui.ctaSecondary")}
    </Button>
  );

  return (
    <>
      <SeoHead
        title={c.seoTitle}
        description={c.seoDescription}
        canonicalPath={path}
        alternates={buildAlternates(path)}
        ogType="website"
        jsonLd={jsonLd}
      />

      <SkipLink />
      <Navbar onBookingClick={() => setBookingOpen(true)} />

      <main id="main-content" className="page-main min-h-screen">
        {/* Hero: same composition as the offer pages (copy left, scope card right). */}
        <section className="section-y bg-gradient-hero relative">
          <div className="container mx-auto px-4 lg:px-6">
            <Link to="/capabilities" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6">
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              {t("servicePages.ui.back")}
            </Link>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
              <div className="min-w-0">
                <p className="eyebrow eyebrow-accent mb-3">{c.eyebrow}</p>
                <h1 className="display-1 mb-3">{c.h1}</h1>
                <h2 className="font-display text-xl md:text-2xl font-medium tracking-tight text-foreground mt-5 mb-4">
                  {c.subheading}
                </h2>
                <p className="lede mb-6 max-w-xl">{c.intro}</p>

                <div className="flex flex-col sm:flex-row gap-3 mb-6">
                  {primaryCta()}
                  {bookingCta}
                </div>

                <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
                  {c.trust.map((item, i) => {
                    const Icon = TRUST_ICONS[i] ?? Check;
                    return (
                      <li key={item} className="inline-flex items-center gap-1.5">
                        <Icon className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
                        {item}
                      </li>
                    );
                  })}
                </ul>
              </div>

              <OfferComparisonCard
                included={c.scope.included}
                excluded={c.scope.excluded}
                excludedIntro={c.scope.excludedIntro}
              />
            </div>
          </div>
        </section>

        {/* The problem */}
        <section className="section-y border-b border-border">
          <div className="container mx-auto px-4 lg:px-6">
            <SectionHeader index={nextIndex()} label={c.overview.label} title={c.overview.title} />
            <div className="max-w-3xl space-y-4">
              {c.overview.body.map((p, i) => (
                <p key={i} className="text-base text-muted-foreground leading-relaxed">{p}</p>
              ))}
            </div>
          </div>
        </section>

        {/* Routing table (hub only): points to the existing offers instead of repeating them. */}
        {c.routes && (
          <section id="starting-point" className="section-y border-b border-border">
            <div className="container mx-auto px-4 lg:px-6">
              <SectionHeader index={nextIndex()} label={c.routes.label} title={c.routes.title} aside={c.routes.intro} />
              <ul className="grid sm:grid-cols-2 gap-x-8 gap-y-10">
                {c.routes.items.map((r) => (
                  <li key={r.name} className="row-top flex flex-col">
                    <p className="text-sm text-muted-foreground leading-relaxed">{r.need}</p>
                    <h3 className="font-display text-xl font-bold tracking-tight text-foreground mt-3">{r.name}</h3>
                    <p className="eyebrow eyebrow-accent mt-2">{r.meta}</p>
                    <Link to={r.href} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-secondary hover:underline">
                      {r.cta}
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="mt-10 text-sm text-muted-foreground max-w-2xl">{c.routes.note}</p>
            </div>
          </section>
        )}

        {/* Who it is for + what we take on, side by side on desktop */}
        {(c.audience || c.capabilities) && (
          <section className="section-y border-b border-border">
            <div className={`container mx-auto px-4 lg:px-6 grid gap-12 ${c.audience && c.capabilities ? "lg:grid-cols-2" : ""}`}>
              {c.audience && (
                <div className="min-w-0">
                  <SectionHeader index={nextIndex()} label={c.audience.label} title={c.audience.title} size="md" />
                  <ul className="space-y-3">
                    {c.audience.items.map((item, i) => (
                      <FeatureRow key={i} Icon={Check} body={item} />
                    ))}
                  </ul>
                  {c.audience.note && <p className="mt-6 text-sm text-muted-foreground">{c.audience.note}</p>}
                </div>
              )}
              {c.capabilities && (
                <div className="min-w-0">
                  <SectionHeader index={nextIndex()} label={c.capabilities.label} title={c.capabilities.title} size="md" />
                  <ul className="space-y-3">
                    {c.capabilities.items.map((item, i) => (
                      <FeatureRow key={i} Icon={Check} body={item} />
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Tools (hub only) */}
        {c.tools && (
          <section className="section-y-sm border-b border-border">
            <div className="container mx-auto px-4 lg:px-6">
              <SectionHeader index={nextIndex()} label={c.tools.label} title={c.tools.title} size="md" />
              <p className="max-w-3xl text-base text-muted-foreground leading-relaxed">{c.tools.body}</p>
            </div>
          </section>
        )}

        {/* How it works: same step row as the offer pages */}
        <section className="section-y border-b border-border">
          <div className="container mx-auto px-4 lg:px-6">
            <SectionHeader index={nextIndex()} label={c.process.label} title={c.process.title} />
            <ol className={`grid gap-x-8 gap-y-10 sm:grid-cols-2 ${c.process.steps.length > 4 ? "lg:grid-cols-5" : "lg:grid-cols-4"}`}>
              {c.process.steps.map((step, i) => {
                const StepIcon = STEP_ICONS[i] ?? Search;
                return (
                  <li key={i} className="row-top flex gap-4 lg:flex-col">
                    <span className="icon-tile h-11 w-11">
                      <StepIcon className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="eyebrow eyebrow-accent mb-1">{t("offerPage.ui.howItWorks.stepLabel", { n: i + 1 })}</p>
                      <p className="font-display text-lg font-bold tracking-tight text-foreground mt-2 mb-2">{step.title}</p>
                      <p className="text-sm text-muted-foreground leading-relaxed">{step.body}</p>
                    </div>
                  </li>
                );
              })}
            </ol>

            <div className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <Link to="/works" className="text-secondary hover:underline">{t("offerPage.ui.links.work")}</Link>
              <Link to="/trust" className="text-secondary hover:underline">{t("offerPage.ui.links.trust")}</Link>
            </div>
          </div>
        </section>

        {/* What we need from you */}
        {c.inputs && (
          <section className="section-y-sm border-b border-border">
            <div className="container mx-auto px-4 lg:px-6">
              <SectionHeader index={nextIndex()} label={c.inputs.label} title={c.inputs.title} size="md" />
              <ul className="grid sm:grid-cols-2 gap-x-8 gap-y-3">
                {c.inputs.items.map((input, i) => (
                  <FeatureRow key={i} Icon={ClipboardCheck} body={input} />
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* A related service that lives elsewhere (one modest link) */}
        {c.related && (
          <section className="section-y-sm border-b border-border">
            <div className="container mx-auto px-4 lg:px-6">
              <SectionHeader index={nextIndex()} label={c.related.label} className="mb-6" />
              <div className="max-w-3xl">
                <h2 className="display-3 mb-3">{c.related.title}</h2>
                <p className="text-base text-muted-foreground leading-relaxed">{c.related.body}</p>
                {isExternal(c.related.href) ? (
                  <a
                    href={c.related.href}
                    target="_blank"
                    rel="noopener"
                    className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-secondary hover:underline"
                  >
                    {c.related.linkLabel}
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                ) : (
                  <Link to={c.related.href} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-secondary hover:underline">
                    {c.related.linkLabel}
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </div>
          </section>
        )}

        {/* FAQ: visible content mirrors the FAQPage schema 1:1 */}
        <section className="section-y">
          <div className="container mx-auto px-4 lg:px-6 max-w-3xl">
            <SectionHeader index={nextIndex()} label={c.faq.label} title={c.faq.title} />
            <div className="rows">
              {c.faq.items.map((item) => (
                <details key={item.q} className="group">
                  <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 py-5 transition-colors hover:text-accent-strong [&::-webkit-details-marker]:hidden">
                    <h3 className="font-display text-lg font-bold tracking-tight">{item.q}</h3>
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center text-foreground transition-transform duration-200 group-open:rotate-180">
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </summary>
                  <p className="max-w-2xl pb-6 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="section-y bg-gradient-hero">
          <div className="container mx-auto px-4 lg:px-6 text-center">
            <h2 className="display-2 mb-4">{c.finalCta.title}</h2>
            <p className="text-muted-foreground mb-8 max-w-xl mx-auto">{c.finalCta.body}</p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              {primaryCta()}
              {bookingCta}
            </div>
          </div>
        </section>
      </main>

      <Footer onBookingClick={() => setBookingOpen(true)} />
      <CookieConsent />
      <BookingModal isOpen={bookingOpen} onClose={() => setBookingOpen(false)} />
    </>
  );
}
