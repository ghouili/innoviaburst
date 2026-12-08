import { useTranslation } from "react-i18next";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Clock } from "lucide-react";
import { SiteLink as Link } from "@/components/SiteLink";

interface Build {
  tag: string;
  desc: string;
  scope: string;
  timeline: string;
}

/**
 * Example-build cards for offer pages.
 *
 * Deliberately NOT case studies: these describe the SHAPE and scope of the kind
 * of MVP we build, not specific client engagements. The disclaimer is rendered
 * prominently and the cards carry no client names, logos or claimed results — so
 * there is nothing a prospect could ask us to substantiate that we can't. When
 * real, named case studies exist, this block is replaced by them.
 */
export function RepresentativeBuilds({
  data,
  index,
}: {
  data: { heading: string; disclaimer: string; items: Build[] };
  /** Section number, supplied by the page so numbering follows render order. */
  index?: string;
}) {
  const { t } = useTranslation();

  return (
    <div>
      <SectionHeader
        index={index}
        label={t("sectionLabels.builds")}
        title={data.heading}
        aside={data.disclaimer}
        size="md"
      />

      <ul className="grid gap-x-8 gap-y-8 sm:grid-cols-3">
        {data.items.map((b, i) => (
          <li
            key={i}
            className="row-top flex flex-col"
          >
            <p className="eyebrow eyebrow-accent mb-2">
              {b.tag}
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground flex-1">{b.desc}</p>
            <div className="mt-4 space-y-1.5 border-t border-border pt-3">
              <p className="text-xs text-muted-foreground">{b.scope}</p>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Clock className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
                {b.timeline}
              </p>
            </div>
          </li>
        ))}
      </ul>

      <p className="mt-6 text-sm">
        <Link to="/works" className="text-secondary hover:underline">
          {t("offerPage.ui.links.work")}
        </Link>
      </p>
    </div>
  );
}
