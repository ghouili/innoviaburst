import { useTranslation } from "react-i18next";

/**
 * Founder's-note trust card (spec P1-10).
 *
 * Deliberately NOT a testimonial: it is a signed statement about how we work,
 * which is a claim we can stand behind today, rather than a quote attributed to
 * a client we don't have permission to name. The "proof placeholder" box that
 * used to sit underneath is not rendered: nothing shows there until real proof
 * exists (the copy stays in i18n under offerDetails.*.proofPlaceholder).
 *
 * When real quotes exist, this block is the container: swap the note for the
 * quote and the monogram for the client's avatar.
 */
export function FounderNote({ note }: { note: string }) {
  const { t } = useTranslation();

  return (
    <div className="max-w-3xl">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        {/* Monogram — an SVG mark, not a stock portrait of a person who doesn't exist */}
        <svg
          viewBox="0 0 56 56"
          className="h-14 w-14 shrink-0"
          role="presentation"
          aria-hidden="true"
          focusable="false"
        >
          <rect width="56" height="56" fill="hsl(var(--foreground))" />
          <text
            x="28"
            y="34"
            textAnchor="middle"
            fontSize="20"
            fontWeight="700"
            fill="hsl(var(--background))"
            fontFamily="Space Grotesk, Inter, system-ui, sans-serif"
          >
            IB
          </text>
          <circle cx="43" cy="14" r="4" fill="hsl(var(--orange))" />
        </svg>

        <div className="min-w-0">
          <p className="eyebrow eyebrow-accent mb-2">
            {t("offerPage.ui.founderNoteLabel")}
          </p>
          <p className="text-lg text-foreground leading-relaxed">{note}</p>

          {/* Signed — a named, accountable person, not an anonymous studio */}
          <p className="mt-5 font-mono text-xs font-medium uppercase tracking-[0.06em] text-foreground">
            {t("offerPage.ui.founderName")}
            <span className="text-muted-foreground">
              {" · "}
              {t("offerPage.ui.founderRole")}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
