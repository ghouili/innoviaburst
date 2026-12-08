import { useTranslation } from "react-i18next";
import { SiteLink as Link } from "@/components/SiteLink";
import { ArrowLeft, ArrowRight, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Reusable "coming soon / under construction" state.
 *
 * V2 register: mono status label, display headline, one line of copy and the
 * ways out: back to home, book a call, or the work index. Written to be dropped into any in-progress
 * surface, not just /coming-soon. An untranslated locale or an unfinished
 * section can render it with its own title and description while everything
 * else stays identical.
 *
 * Every default comes from i18n, so a caller that passes nothing still gets
 * fully localized copy rather than English baked into the component.
 */
export interface ComingSoonProps {
  /** Overrides the default headline. */
  title?: string;
  /** Overrides the default one-line explanation. */
  description?: string;
  /** Where the primary CTA goes. Defaults to the home page. */
  backHref?: string;
  /**
   * Opens the booking modal. Optional because this can be dropped onto a
   * surface that mounts no modal, in which case the secondary CTA links to the
   * contact page instead.
   */
  onBookCall?: () => void;
  /**
   * Heading level for the title. Defaults to `h1` because the usual case is a
   * whole page standing in for missing content. Drop to `h2` when embedding it
   * as an unfinished section inside a page that already owns its h1, so the
   * page keeps exactly one.
   */
  headingLevel?: "h1" | "h2";
  /** Link to the work index under the CTAs. Pass null to hide it (e.g. on /works itself). */
  worksHref?: string | null;
  className?: string;
}

export function ComingSoon({
  title,
  description,
  backHref = "/",
  onBookCall,
  headingLevel: Heading = "h1",
  worksHref = "/works",
  className = "",
}: ComingSoonProps) {
  const { t } = useTranslation();

  return (
    <section className={`section-y ${className}`}>
      <div className="container mx-auto px-4 lg:px-6">
        <div className="max-w-4xl">
          <p className="eyebrow">
            <span className="h-[7px] w-[7px] shrink-0 self-center bg-primary" aria-hidden="true" />
            <span>{t("comingSoon.state.eyebrow")}</span>
          </p>

          <Heading className="display-1 mt-6">{title ?? t("comingSoon.state.title")}</Heading>

          <span className="mt-8 block h-[3px] w-14 bg-primary" aria-hidden="true" />

          <p className="lede mt-8 max-w-xl text-pretty">
            {description ?? t("comingSoon.state.description")}
          </p>

          <div className="mt-10 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Button variant="hero" size="lg" asChild className="w-full sm:w-auto min-h-[48px]">
              <Link to={backHref}>
                <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
                {t("comingSoon.state.backCta")}
              </Link>
            </Button>

            {onBookCall ? (
              <Button
                variant="hero-outline"
                size="lg"
                onClick={onBookCall}
                className="w-full sm:w-auto min-h-[48px]"
              >
                <CalendarDays className="mr-2 h-4 w-4" aria-hidden="true" />
                {t("comingSoon.state.bookCta")}
              </Button>
            ) : (
              <Button variant="hero-outline" size="lg" asChild className="w-full sm:w-auto min-h-[48px]">
                <Link to="/contact">
                  <CalendarDays className="mr-2 h-4 w-4" aria-hidden="true" />
                  {t("comingSoon.state.bookCta")}
                </Link>
              </Button>
            )}
          </div>

          {worksHref && (
            <p className="mt-12 border-t border-border pt-6">
              <Link to={worksHref} className="link-rule inline-flex min-h-[44px] items-center gap-2 font-semibold">
                {t("sectionLabels.allWork")}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

export default ComingSoon;
