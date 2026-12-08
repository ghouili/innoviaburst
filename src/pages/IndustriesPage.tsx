import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { SiteLink as Link } from "@/components/SiteLink";
import { SeoHead, buildAlternates, siteUrl } from "@/components/SeoHead";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { CookieConsent } from "@/components/CookieConsent";
import { BookingModal } from "@/components/BookingModal";
import { SkipLink } from "@/components/SkipLink";
import { Button } from "@/components/ui/button";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { ArrowLeft, ArrowRight, Briefcase, Rocket, Building2, Stethoscope, ShoppingCart, Check } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { breadcrumbJsonLd, orgJsonLd, websiteJsonLd } from "@/seo/jsonld";

interface Industry {
  id: string;
  icon: LucideIcon;
  primary: boolean;
  title: string;
  description: string;
  typicalWorkflows: string[];
  toolStacks: string[];
  buyingTriggers: string[];
  exampleKPIs: string[];
}

// Icons + primary/coming flag stay in TS (structural, non-copy). The display
// COPY lives in i18n under `industriesPage.items.<id>.*` (see en.json).
const INDUSTRY_META: { id: string; icon: LucideIcon; primary: boolean }[] = [
  { id: "professional-services", icon: Briefcase, primary: true },
  { id: "b2b-saas", icon: Rocket, primary: true },
  { id: "property-real-estate", icon: Building2, primary: false },
  { id: "healthcare-clinics", icon: Stethoscope, primary: false },
  { id: "ecommerce-dtc", icon: ShoppingCart, primary: false },
];

export default function IndustriesPage() {
  const { t } = useTranslation();
  const [bookingOpen, setBookingOpen] = useState(false);

  const industries: Industry[] = INDUSTRY_META.map((meta) => ({
    id: meta.id,
    icon: meta.icon,
    primary: meta.primary,
    title: t(`industriesPage.items.${meta.id}.title`),
    description: t(`industriesPage.items.${meta.id}.description`),
    typicalWorkflows: t(`industriesPage.items.${meta.id}.typicalWorkflows`, { returnObjects: true }) as string[],
    toolStacks: t(`industriesPage.items.${meta.id}.toolStacks`, { returnObjects: true }) as string[],
    buyingTriggers: t(`industriesPage.items.${meta.id}.buyingTriggers`, { returnObjects: true }) as string[],
    exampleKPIs: t(`industriesPage.items.${meta.id}.exampleKPIs`, { returnObjects: true }) as string[],
  }));

  const primaryIndustries = industries.filter(i => i.primary);
  const comingIndustries = industries.filter(i => !i.primary);

  const jsonLd = useMemo(
    () => [
      orgJsonLd(),
      websiteJsonLd(),
      breadcrumbJsonLd([
        { name: "Home", url: siteUrl },
        { name: "Industries", url: `${siteUrl}/industries` },
      ]),
    ],
    []
  );

  return (
    <>
      <SeoHead
        title={t("seo.industries.title")}
        description={t("seo.industries.description")}
        canonicalPath="/industries"
        alternates={buildAlternates("/industries")}
        jsonLd={jsonLd}
      />

      <SkipLink />
      <Navbar onBookingClick={() => setBookingOpen(true)} />

      <main id="main-content" className="page-main min-h-screen">
        {/* Hero */}
        <section className="section-y bg-gradient-hero">
          <div className="container mx-auto px-4 lg:px-6">
            <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6">
              <ArrowLeft className="w-4 h-4" />
              {t("industriesPage.backToHome")}
            </Link>
            <h1 className="display-1 mb-4">
              {t("industriesPage.headingPrefix")}{t("industriesPage.headingHighlight")}<span className="display-stop">.</span>
            </h1>
            <p className="text-lg text-muted-foreground max-w-2xl">
              {t("industriesPage.intro")}
            </p>
          </div>
        </section>

        {/* Primary Industries */}
        <section className="section-y">
          <div className="container mx-auto px-4 lg:px-6">
            <SectionHeader index="01" label={t("sectionLabels.sectors")} title={t("industriesPage.primaryHeading")} />
            <div className="rows">
              {primaryIndustries.map((industry, index) => (
                <div key={index} className="py-10 lg:py-14">
                  <div className="flex items-start gap-4 mb-8">
                    <span className="font-mono text-xs font-medium text-accent-strong pt-2 w-7 shrink-0" aria-hidden="true">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div className="icon-tile h-14 w-14">
                      <industry.icon className="w-7 h-7" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="display-3">{industry.title}</h3>
                      <p className="text-muted-foreground">{industry.description}</p>
                    </div>
                  </div>

                  <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {/* Workflows */}
                    <div>
                      <h4 className="eyebrow eyebrow-accent mb-3">{t("industriesPage.workflowsHeading")}</h4>
                      <ul className="space-y-2">
                        {industry.typicalWorkflows.map((workflow, i) => (
                          <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                            <Check className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                            {workflow}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Tool Stacks */}
                    <div>
                      <h4 className="eyebrow eyebrow-accent mb-3">{t("industriesPage.toolsHeading")}</h4>
                      <div className="flex flex-wrap gap-2">
                        {industry.toolStacks.map((tool, i) => (
                          <span key={i} className="tag tag-muted">
                            {tool}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Buying Triggers */}
                    <div>
                      <h4 className="eyebrow eyebrow-accent mb-3">{t("industriesPage.triggersHeading")}</h4>
                      <ul className="space-y-2">
                        {industry.buyingTriggers.map((trigger, i) => (
                          <li key={i} className="text-sm text-muted-foreground">• {trigger}</li>
                        ))}
                      </ul>
                    </div>

                    {/* Example KPIs */}
                    <div>
                      <h4 className="eyebrow eyebrow-accent mb-3">{t("industriesPage.kpisHeading")}</h4>
                      <ul className="space-y-2">
                        {industry.exampleKPIs.map((kpi, i) => (
                          <li key={i} className="text-sm font-medium text-foreground">{kpi}</li>
                        ))}
                      </ul>
                      <p className="mt-3 text-xs text-muted-foreground">{t("industriesPage.kpisNote")}</p>
                    </div>
                  </div>

                  <div className="mt-8">
                    <Button variant="outline" onClick={() => setBookingOpen(true)}>
                      {t("industriesPage.discussPrefix")}{industry.title.split(' ')[0]}{t("industriesPage.discussSuffix")}
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Coming Industries */}
        <section className="section-y border-t border-border">
          <div className="container mx-auto px-4 lg:px-6">
            <SectionHeader
              index="02"
              label={t("sectionLabels.upcoming")}
              title={t("industriesPage.comingHeading")}
              aside={t("industriesPage.comingText")}
            />
            <div className="grid md:grid-cols-3 gap-x-8 gap-y-10">
              {comingIndustries.map((industry, index) => (
                <div key={index} className="row-top">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="icon-tile icon-tile-outline h-11 w-11">
                      <industry.icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <h3 className="text-lg font-bold text-foreground">{industry.title}</h3>
                  </div>
                  <p className="text-sm text-muted-foreground mb-4">{industry.description}</p>
                  <div className="flex flex-wrap gap-2 mb-4">
                    {industry.typicalWorkflows.slice(0, 3).map((workflow, i) => (
                      <span key={i} className="tag tag-muted">
                        {workflow}
                      </span>
                    ))}
                  </div>
                  <p className="eyebrow">{t("industriesPage.comingSoon")}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="section-y bg-gradient-hero">
          <div className="container mx-auto px-4 lg:px-6 text-center">
            <h2 className="display-2 mb-4">{t("industriesPage.ctaHeading")}</h2>
            <p className="text-muted-foreground mb-6 max-w-xl mx-auto">
              {t("industriesPage.ctaText")}
            </p>
            <Button variant="hero" size="lg" onClick={() => setBookingOpen(true)} className="w-full sm:w-auto">
              {t("industriesPage.ctaButton")}
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </section>
      </main>

      <Footer />
      <CookieConsent />
      <BookingModal isOpen={bookingOpen} onClose={() => setBookingOpen(false)} />
    </>
  );
}