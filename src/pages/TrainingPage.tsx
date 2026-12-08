import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { SiteLink as Link } from "@/components/SiteLink";
import {
  ArrowLeft,
  ArrowRight,
  Workflow,
  Bot,
  ShieldCheck,
  Scale,
  MonitorPlay,
  Users,
  Award,
  Cog,
  Code2,
  Rocket,
  Handshake,
  ChevronDown,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { SeoHead, buildAlternates, siteUrl } from "@/components/SeoHead";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { CookieConsent } from "@/components/CookieConsent";
import { BookingModal } from "@/components/BookingModal";
import { TrainingRequestModal } from "@/components/training/TrainingRequestModal";
import type { TrainingModalMode } from "@/components/training/TrainingRequestModal";
import { SkipLink } from "@/components/SkipLink";
import { Button } from "@/components/ui/button";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { PillBadge } from "@/components/ui/pill-badge";
import { FourTracksVisual } from "@/components/sections/heroes/FourTracksVisual";
import { TrackExplorer } from "@/components/training/TrackExplorer";
import { BookingProcessRail } from "@/components/training/BookingProcessRail";
import {
  breadcrumbJsonLd,
  orgJsonLd,
  websiteJsonLd,
  serviceJsonLd,
  faqJsonLd,
  howToJsonLd,
  courseListJsonLd,
} from "@/seo/jsonld";

interface CopyItem {
  title: string;
  description: string;
}
interface TrackItem extends CopyItem {
  topics: string[];
}
interface FaqItem {
  question: string;
  answer: string;
}

// Structural metadata (icons only) stays in TS. All display COPY lives in i18n
// under `trainingPage.*` so it localizes. Order maps 1:1 to the i18n arrays.
const TRACK_ICONS: LucideIcon[] = [Bot, Code2, Workflow, Scale];
const FORMAT_ICONS: LucideIcon[] = [MonitorPlay, Users, Award];
const AUDIENCE_ICONS: LucideIcon[] = [Cog, Code2, Rocket, ShieldCheck];


export default function TrainingPage() {
  const { t } = useTranslation();
  const [bookingOpen, setBookingOpen] = useState(false);
  // One modal, two modes: `null` is closed, otherwise the active flow.
  const [trainingModal, setTrainingModal] = useState<TrainingModalMode | null>(null);

  const tracks = t("trainingPage.tracks.items", { returnObjects: true }) as TrackItem[];
  const formats = t("trainingSection.formats", { returnObjects: true }) as CopyItem[];
  const audience = t("trainingPage.audience.items", { returnObjects: true }) as CopyItem[];
  const steps = t("trainingPage.how.steps", { returnObjects: true }) as CopyItem[];
  const faq = t("trainingPage.faq.items", { returnObjects: true }) as FaqItem[];

  const jsonLd = useMemo(
    () => [
      orgJsonLd(),
      websiteJsonLd(),
      breadcrumbJsonLd([
        { name: "Home", url: siteUrl },
        { name: "Training", url: `${siteUrl}/training` },
      ]),
      serviceJsonLd({
        name: t("trainingPage.schema.serviceName"),
        description: t("trainingPage.schema.serviceDescription"),
        url: `${siteUrl}/training`,
        serviceType: [
          "AI training",
          "Software development training",
          "Automation training",
          "AI governance training",
        ],
      }),
      ...(Array.isArray(faq) && faq.length
        ? [faqJsonLd(faq.map((f) => ({ question: f.question, answer: f.answer })))]
        : []),
      ...(Array.isArray(steps) && steps.length
        ? [
            howToJsonLd({
              name: t("trainingPage.how.heading"),
              description: t("trainingPage.schema.serviceDescription"),
              steps: steps.map((s) => ({ name: s.title, text: s.description })),
            }),
          ]
        : []),
      ...(Array.isArray(tracks) && tracks.length
        ? courseListJsonLd({
            url: "/training",
            courses: tracks.map((tr) => ({ name: tr.title, description: tr.description })),
          })
        : []),
    ],
    [t, faq, steps, tracks]
  );

  return (
    <>
      <SeoHead
        title={t("seo.training.title")}
        description={t("seo.training.description")}
        canonicalPath="/training"
        alternates={buildAlternates("/training")}
        jsonLd={jsonLd}
      />

      <SkipLink />
      <Navbar onBookingClick={() => setBookingOpen(true)} />

      <main id="main-content" className="page-main min-h-screen">
        {/* Hero */}
        <section className="section-y bg-gradient-hero">
          <div className="container mx-auto px-4 lg:px-6">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              {t("trainingPage.backToHome")}
            </Link>

            <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
              <div className="min-w-0">
                <PillBadge variant="category" size="lg">
                  <span className="w-2 h-2 rounded-full bg-orange shrink-0" aria-hidden="true" />
                  {t("trainingPage.eyebrow")}
                </PillBadge>

                <h1 className="display-1 display-1-long mt-6">
                  {t("trainingPage.headingPrefix")}
                  {t("trainingPage.headingHighlight")}
                  <span className="display-stop">.</span>
                </h1>

                <p className="lede mt-6 max-w-xl">
                  {t("trainingPage.intro")}
                </p>
                <p className="mt-4 max-w-xl text-sm leading-relaxed text-foreground">
                  {t("trainingPage.trainerLine")}
                </p>

                {/* One prominent CTA. The partner journey is a different
                    audience entirely, so it drops to a labelled text link here
                    and gets its own strip further down rather than competing
                    with the booking action. */}
                <div className="mt-8">
                  <p className="eyebrow eyebrow-accent">
                    {t("trainingPage.forTeamsEyebrow")}
                  </p>
                  <div className="mt-3">
                    <Button
                      variant="hero"
                      size="lg"
                      onClick={() => setTrainingModal("booking")}
                      className="w-full sm:w-auto min-h-[48px]"
                    >
                      {t("trainingPage.ctaPrimary")}
                      <ArrowRight className="w-4 h-4 ml-2" aria-hidden="true" />
                    </Button>
                  </div>

                  <p className="mt-5 text-sm text-muted-foreground">
                    {t("trainingPage.partnerLinkPrefix")}{" "}
                    <button
                      type="button"
                      onClick={() => setTrainingModal("partner")}
                      className="inline-flex items-center gap-1 font-semibold text-secondary underline underline-offset-4 hover:text-deep-blue-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                    >
                      {t("trainingPage.partnerLinkCta")}
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </p>
                </div>
              </div>

              <div className="min-w-0 hidden lg:block">
                <FourTracksVisual className="w-full max-w-[520px] mx-auto lg:ml-auto" />
              </div>
            </div>
          </div>
        </section>

        {/* Training tracks as a tabbed explorer. Every panel is force-mounted
            so all four tracks stay in the pre-rendered HTML. */}
        <section id="tracks" className="section-y border-t border-border">
          <div className="container mx-auto px-4 lg:px-6">
            <SectionHeader
              index="01"
              label={t("sectionLabels.tracks")}
              title={t("trainingPage.tracks.heading")}
              aside={t("trainingPage.tracks.intro")}
            />
            <TrackExplorer tracks={tracks} icons={TRACK_ICONS} />
          </div>
        </section>

        {/* Ways to learn (formats) */}
        <section className="section-y">
          <div className="container mx-auto px-4 lg:px-6">
            <SectionHeader index="02" label={t("sectionLabels.formats")} title={t("trainingPage.formatsHeading")} />
            <div className="grid sm:grid-cols-3 gap-x-8 gap-y-10">
              {Array.isArray(formats) &&
                formats.map((format, i) => {
                  const Icon = FORMAT_ICONS[i] ?? MonitorPlay;
                  const isAccent = i === 2;
                  return (
                    <div key={format.title} className="row-top">
                      <div className="flex items-center justify-between gap-3">
                        <div
                          className={`icon-tile w-11 h-11 ${isAccent ? "icon-tile-accent" : ""}`}
                        >
                          <Icon className="w-5 h-5" aria-hidden="true" />
                        </div>
                        {/* No /60 opacity: it measured 2.37:1. aria-hidden hides
                            it from AT but sighted users still read it. */}
                        <span className="font-mono text-xs font-medium tabular-nums text-accent-strong" aria-hidden="true">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                      </div>
                      <h3 className="mt-5 font-display text-xl font-bold tracking-tight text-foreground">{format.title}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                        {format.description}
                      </p>
                    </div>
                  );
                })}
            </div>
          </div>
        </section>

        {/* Who it's for */}
        <section className="section-y border-t border-border">
          <div className="container mx-auto px-4 lg:px-6">
            <SectionHeader index="03" label={t("sectionLabels.audience")} title={t("trainingPage.audience.heading")} />
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-10">
              {Array.isArray(audience) &&
                audience.map((item, i) => {
                  const Icon = AUDIENCE_ICONS[i] ?? Cog;
                  return (
                    <div key={item.title} className="row-top flex items-start gap-3">
                      <div className="icon-tile w-10 h-10">
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div>
                        <h3 className="text-base font-semibold text-foreground">{item.title}</h3>
                        <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </section>

        {/* Booking process rail */}
        <section className="section-y">
          <div className="container mx-auto px-4 lg:px-6">
            <SectionHeader index="04" label={t("sectionLabels.process")} title={t("trainingPage.how.heading")} />
            <BookingProcessRail steps={steps} />
          </div>
        </section>

        {/* Partners: two honest placeholder slots plus the standard every
            partner has to meet. No stars, no logo wall, no named quotes. */}

        {/* Partner journey: one visually distinct strip, kept away from the
            booking CTA so the two audiences never compete. */}
        <section className="section-y-sm border-t border-border">
          <div className="container mx-auto px-4 lg:px-6">
            <div>
              <SectionHeader index="05" label={t("trainingPage.forProvidersEyebrow")} className="mb-8" />
              <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-4 min-w-0">
                  <span className="icon-tile h-12 w-12">
                    <Handshake className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="display-3">
                      {t("trainingPage.partnerStrip.heading")}
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                      {t("trainingPage.partnerStrip.body")}
                    </p>
                  </div>
                </div>
                <Button
                  variant="hero-outline"
                  size="lg"
                  onClick={() => setTrainingModal("partner")}
                  className="w-full shrink-0 sm:w-auto min-h-[48px]"
                >
                  <Handshake className="w-4 h-4 mr-2" aria-hidden="true" />
                  {t("trainingPage.ctaPartner")}
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ — visible content mirrors the FAQPage schema 1:1 */}
        <section className="section-y border-t border-border">
          <div className="container mx-auto px-4 lg:px-6 max-w-3xl">
            <SectionHeader index="06" label={t("sectionLabels.faq")} title={t("trainingPage.faq.heading")} />
            <div className="rows">
              {Array.isArray(faq) &&
                faq.map((item) => (
                  <details key={item.question} className="group">
                    <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 py-5 transition-colors hover:text-accent-strong [&::-webkit-details-marker]:hidden">
                      <h3 className="font-display text-lg font-bold tracking-tight">{item.question}</h3>
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center text-foreground transition-transform duration-200 group-open:rotate-180">
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </summary>
                    <p className="max-w-2xl pb-6 text-sm leading-relaxed text-muted-foreground">{item.answer}</p>
                  </details>
                ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="section-y bg-gradient-hero">
          <div className="container mx-auto px-4 lg:px-6 text-center">
            <h2 className="display-2 mb-4">
              {t("trainingPage.finalHeading")}
            </h2>
            <p className="text-muted-foreground mb-6 max-w-xl mx-auto">{t("trainingPage.finalText")}</p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Button variant="hero" size="lg" onClick={() => setTrainingModal("booking")} className="w-full sm:w-auto">
                {t("trainingPage.ctaPrimary")}
                <ArrowRight className="w-4 h-4 ml-2" aria-hidden="true" />
              </Button>
              <Button
                variant="hero-outline"
                size="lg"
                onClick={() => setTrainingModal("partner")}
                className="w-full sm:w-auto"
              >
                <Handshake className="w-4 h-4 mr-2" aria-hidden="true" />
                {t("trainingPage.ctaPartner")}
              </Button>
            </div>
          </div>
        </section>
      </main>

      <Footer onBookingClick={() => setBookingOpen(true)} />
      <CookieConsent />
      <BookingModal isOpen={bookingOpen} onClose={() => setBookingOpen(false)} />
      <TrainingRequestModal
        isOpen={trainingModal !== null}
        mode={trainingModal ?? "booking"}
        onClose={() => setTrainingModal(null)}
      />
    </>
  );
}
