import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Section header in the V2 register: accent index, mono label, hairline rule,
 * then the display heading with an optional aside on the right.
 *
 *   01  SCOPE ────────────────────────────────
 *   What you get                    Short aside
 *
 * `label` always comes from i18n. `title` is optional, for sections whose
 * headings are the items themselves (the answer-first Q&A block).
 */
export interface SectionHeaderProps {
  /** Two-digit section number, e.g. "01". Omit on pages without numbered sections. */
  index?: string;
  /** Mono label (i18n). */
  label: string;
  title?: ReactNode;
  aside?: ReactNode;
  /** Heading level. Defaults to h2. */
  as?: "h2" | "h3";
  /** Heading size: "lg" is the section H2 scale, "md" a step down for dense columns. */
  size?: "lg" | "md";
  titleId?: string;
  className?: string;
}

export function SectionHeader({
  index,
  label,
  title,
  aside,
  as: Heading = "h2",
  size = "lg",
  titleId,
  className,
}: SectionHeaderProps) {
  return (
    <header className={cn("section-header", className)}>
      <div className="section-header__label">
        <p className="eyebrow">
          {index && <b>{index}</b>}
          <span>{label}</span>
        </p>
        <span className="section-header__rule" aria-hidden="true" />
      </div>
      {(title || aside) && (
        <div className="section-header__body">
          {title && (
            <Heading id={titleId} className={size === "lg" ? "display-2" : "display-3"}>
              {title}
            </Heading>
          )}
          {aside && <div className="section-header__aside">{aside}</div>}
        </div>
      )}
    </header>
  );
}

export default SectionHeader;
