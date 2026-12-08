import { useTranslation } from "react-i18next";
import { SiteLink as Link } from "@/components/SiteLink";
import { ArrowLeft, ArrowRight, Clock, ShieldCheck, CalendarDays, CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MvpHeroVisual } from "./MvpHeroVisual";
import { useRevealOnView } from "./useRevealOnView";

/**
 * The /mvp-launch hero, ported from the Claude Design file.
 *
 * Structure is fixed by the page's SEO contract and doesn't move: eyebrow
 * (product name) → single <h1> (the outcome headline, contains "MVP") → keyword
 * <h2> deck → subhead → fact chips → CTAs → compliance trust row.
 *
 * The animation is armed by `useRevealOnView`; until then `data-play` is absent
 * and index.css renders the finished composition. That ordering is what keeps
 * the server HTML and the first client render identical.
 */
export function MvpHero({
  slug,
  onScopeClick,
  onBookClick,
}: {
  slug: string;
  onScopeClick: () => void;
  onBookClick: () => void;
}) {
  const { t } = useTranslation();
  const [ref, playing] = useRevealOnView<HTMLElement>();

  const facts = t(`offerDetails.${slug}.summaryFacts`, { returnObjects: true }) as string[];

  const trust = [
    { key: "gdpr", Icon: CircleCheck },
    { key: "aiAct", Icon: CircleCheck },
    { key: "ip", Icon: CircleCheck },
  ];

  return (
    <section
      ref={ref}
      data-play={playing ? "on" : undefined}
      className="ib-hero relative overflow-hidden section-y"
    >
      <div className="container relative mx-auto px-4 lg:px-6">
        <Link
          to="/capabilities#offers"
          className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t("offerPage.ui.backToOffers")}
        </Link>

        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,1fr)] lg:gap-14">
          {/* ---- Copy column ---- */}
          <div className="flex min-w-0 flex-col items-start gap-5">
            <p className="eyebrow ib-pop" style={{ animationDelay: "0.05s" }}>
              <b aria-hidden="true">/</b>
              <span className="text-balance text-left">{t(`offerDetails.${slug}.eyebrow`)}</span>
            </p>

            <h1
              className="display-1 display-1-long ib-pop"
              style={{ animationDelay: "0.12s" }}
            >
              {t(`offerDetails.${slug}.h1Pre`)}
              {t(`offerDetails.${slug}.h1Accent`)}
              <span className="display-stop">{t(`offerDetails.${slug}.h1Post`)}</span>
            </h1>

            <h2
              className="ib-pop font-display text-xl font-medium tracking-tight text-foreground md:text-2xl"
              style={{ animationDelay: "0.18s" }}
            >
              {t(`offerDetails.${slug}.subheading`)}
            </h2>

            <p
              className="ib-pop lede max-w-[47ch] text-pretty"
              style={{ animationDelay: "0.24s" }}
            >
              {t(`offerDetails.${slug}.heroDescription`)}
            </p>

            {/* Fact chips */}
            <ul className="ib-pop flex flex-wrap items-center gap-2.5" style={{ animationDelay: "0.3s" }}>
              <li className="tag min-h-[36px]">
                <Clock className="h-3.5 w-3.5 shrink-0 text-secondary" aria-hidden="true" />
                {t(`offerDetails.${slug}.timeline`)}
              </li>
              {facts.slice(0, 1).map((fact) => (
                <li
                  key={fact}
                  className="tag min-h-[36px]"
                >
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-secondary" aria-hidden="true" />
                  {fact}
                </li>
              ))}
            </ul>

            {/* CTAs */}
            <div className="ib-pop flex flex-col gap-3 sm:flex-row sm:flex-wrap" style={{ animationDelay: "0.36s" }}>
              <Button
                variant="hero"
                size="lg"
                onClick={onScopeClick}
                className="w-full min-h-[52px] px-6 text-sm sm:w-auto sm:text-base"
              >
                {t("offerPage.ui.ctaPrimary")}
                <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </Button>
              <Button
                variant="hero-outline"
                size="lg"
                onClick={onBookClick}
                className="w-full min-h-[52px] px-6 text-sm sm:w-auto sm:text-base"
              >
                <CalendarDays className="mr-2 h-4 w-4" aria-hidden="true" />
                {t("offerPage.ui.ctaSecondary")}
              </Button>
            </div>

            <p className="ib-pop text-xs text-muted-foreground" style={{ animationDelay: "0.4s" }}>
              {t("offerPage.ui.ctaMicrocopy")}
            </p>

            {/* Compliance trust row */}
            <ul
              className="ib-pop flex w-full flex-wrap items-center gap-x-6 gap-y-2.5 border-t border-border pt-5"
              style={{ animationDelay: "0.44s" }}
            >
              {trust.map(({ key, Icon }) => (
                <li key={key} className="eyebrow items-center">
                  <Icon className="h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
                  {t(`offerPage.ui.trustRow.${key}`)}
                </li>
              ))}
            </ul>
          </div>

          {/* ---- Animated visual ---- */}
          <MvpHeroVisual />
        </div>
      </div>
    </section>
  );
}
