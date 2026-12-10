import { useMemo, useState, useId } from "react";
import { SiteLink as Link } from "@/components/SiteLink";
import { useTranslation } from "react-i18next";
import { SeoHead, buildAlternates, siteUrl } from "@/components/SeoHead";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { CookieConsent } from "@/components/CookieConsent";
import { BookingModal } from "@/components/BookingModal";
import { SkipLink } from "@/components/SkipLink";
import { Button } from "@/components/ui/button";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { FlowText } from "@/components/ui/flow-text";
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  CheckSquare,
  RefreshCw,
  Shield,
  Plug,
  FileText,
  Brain,
  Settings,
  Search,
  Clock,
  Star,
  ShieldCheck,
  Scale,
  ClipboardList,
  Activity,
  BarChart3,
  FileSpreadsheet,
  BookOpen,
  CheckCircle,
  Loader2,
  AlertCircle,
  LayoutTemplate,
  ListChecks,
  Workflow,
  Mail,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { breadcrumbJsonLd, orgJsonLd, websiteJsonLd, localizedUrl } from "@/seo/jsonld";
import { submitLead } from "@/lib/submit-lead";

type CategoryKey = "all" | "roi" | "ai" | "crm" | "ops" | "compliance";
type ResourceKey = "roiCalculator" | "aiChecklist" | "hubspotHygiene" | "complianceRoadmap" | "apiPlaybook" | "ragGuide" | "workflowAudit" | "dpaReference" | "euAiAct" | "icoFairness" | "vendorSecurity" | "monitoringPlaybook" | "revopsScorecard" | "businessCase";
type ResourceType = "Guide" | "Checklist" | "Template" | "Spreadsheet" | "Playbook" | "Reference";
type ResourceTypeKey = "guide" | "checklist" | "template" | "spreadsheet" | "playbook" | "reference";

const typeToKey: Record<ResourceType, ResourceTypeKey> = {
  Guide: "guide",
  Checklist: "checklist",
  Template: "template",
  Spreadsheet: "spreadsheet",
  Playbook: "playbook",
  Reference: "reference",
};

type Resource = {
  icon: LucideIcon;
  key: ResourceKey;
  type: ResourceType;
  category: CategoryKey;
  tags: string[];
  featured?: boolean;
  timeToComplete?: string;
  usefulness?: number;
};

/** Resources are sent by email on request: there is no download behind a card. */
const RESOURCE_EMAIL = "contact@innoviaburst.com";
const mailto = (subject: string) => `mailto:${RESOURCE_EMAIL}?subject=${encodeURIComponent(subject)}`;

const categoryKeys: CategoryKey[] = ["all", "roi", "ai", "crm", "ops", "compliance"];

const resourcesData: Resource[] = [
  {
    icon: Calculator,
    key: "roiCalculator",
    type: "Spreadsheet",
    category: "roi",
    featured: true,
    tags: ["roi", "calculator", "savings", "assessment"],
    timeToComplete: "15 min",
    usefulness: 9,
  },
  {
    icon: CheckSquare,
    key: "aiChecklist",
    type: "Checklist",
    category: "ai",
    featured: true,
    tags: ["ai", "copilot", "deployment", "checklist"],
    timeToComplete: "30 min",
    usefulness: 10,
  },
  {
    icon: RefreshCw,
    key: "hubspotHygiene",
    type: "Checklist",
    category: "crm",
    featured: true,
    tags: ["crm", "hubspot", "quality", "data"],
    timeToComplete: "25 min",
    usefulness: 8,
  },
  {
    icon: Shield,
    key: "complianceRoadmap",
    type: "Guide",
    category: "compliance",
    featured: true,
    tags: ["gdpr", "ai-act", "ico", "roadmap"],
    timeToComplete: "40 min",
    usefulness: 9,
  },
  {
    icon: Plug,
    key: "apiPlaybook",
    type: "Playbook",
    category: "ops",
    tags: ["integration", "api", "reliability", "playbook"],
    timeToComplete: "45 min",
    usefulness: 8,
  },
  {
    icon: Brain,
    key: "ragGuide",
    type: "Guide",
    category: "ai",
    tags: ["knowledge-base", "rag", "governance"],
    timeToComplete: "1 hour",
    usefulness: 9,
  },
  {
    icon: Settings,
    key: "workflowAudit",
    type: "Template",
    category: "ops",
    tags: ["audit", "template", "efficiency", "workflow"],
    timeToComplete: "30 min",
    usefulness: 8,
  },
  {
    icon: FileText,
    key: "dpaReference",
    type: "Reference",
    category: "compliance",
    tags: ["dpa", "privacy", "edpb", "reference"],
    timeToComplete: "10 min",
    usefulness: 8,
  },
  {
    icon: ShieldCheck,
    key: "euAiAct",
    type: "Checklist",
    category: "compliance",
    featured: true,
    tags: ["ai-act", "compliance", "checklist", "gpai", "readiness"],
    timeToComplete: "30 min",
    usefulness: 10,
  },
  {
    icon: Scale,
    key: "icoFairness",
    type: "Template",
    category: "compliance",
    tags: ["ico", "fairness", "gdpr", "bias", "audit", "transparency"],
    timeToComplete: "45 min",
    usefulness: 9,
  },
  {
    icon: ClipboardList,
    key: "vendorSecurity",
    type: "Template",
    category: "compliance",
    tags: ["vendor", "security", "ddq", "dpa", "procurement", "sub-processors"],
    timeToComplete: "20 min",
    usefulness: 9,
  },
  {
    icon: Activity,
    key: "monitoringPlaybook",
    type: "Playbook",
    category: "ops",
    tags: ["zapier", "make", "error-handling", "monitoring", "retries", "webhooks"],
    timeToComplete: "40 min",
    usefulness: 9,
  },
  {
    icon: BarChart3,
    key: "revopsScorecard",
    type: "Checklist",
    category: "crm",
    tags: ["hubspot", "crm", "hygiene", "data-quality", "revops", "scorecard"],
    timeToComplete: "25 min",
    usefulness: 8,
  },
  {
    icon: FileSpreadsheet,
    key: "businessCase",
    type: "Template",
    category: "roi",
    tags: ["roi", "business-case", "template", "savings", "automation"],
    timeToComplete: "30 min",
    usefulness: 8,
  },
];


export default function ResourcesPage() {
  const { t, i18n } = useTranslation();
  const [bookingOpen, setBookingOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<CategoryKey>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortOption, setSortOption] = useState("featured");

  // Translate categories
  const categories = useMemo(() => 
    categoryKeys.map(key => ({
      id: key,
      label: t(`resourcesPage.categories.${key}`)
    })),
    [t]
  );

  // Translate resources
  const resources = useMemo(() =>
    resourcesData.map(resource => ({
      ...resource,
      title: t(`resourcesPage.resources.${resource.key}.title`),
      description: t(`resourcesPage.resources.${resource.key}.description`),
      ctaLabel: t("resourcesPage.resourceCard.requestByEmail"),
      href: mailto(t("resourcesPage.mailSubject", { title: t(`resourcesPage.resources.${resource.key}.title`) })),
      timeToComplete: resource.timeToComplete === "1 hour" ? t("resourcesPage.durationHour") : resource.timeToComplete,
      translatedType: t(`resourcesPage.types.${typeToKey[resource.type]}`)
    })),
    [t]
  );

  const filteredResources = useMemo(() => {
    const byCategory =
      activeCategory === "all"
        ? resources
        : resources.filter((r) => r.category === activeCategory);
    if (!searchTerm.trim()) return byCategory;
    const query = searchTerm.toLowerCase();
    return byCategory.filter((r) => {
      const haystack = [r.title, r.description, r.type, ...(r.tags ?? [])]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [activeCategory, searchTerm, resources]);

  const sortedResources = useMemo(() => {
    const copy = [...filteredResources];
    if (sortOption === "useful") {
      return copy.sort((a, b) => (b.usefulness ?? 0) - (a.usefulness ?? 0));
    }
    return copy.sort(
      (a, b) => Number(b.featured ?? false) - Number(a.featured ?? false)
    );
  }, [filteredResources, sortOption]);

  const startHere = useMemo(
    () => sortedResources.filter((r) => r.featured).slice(0, 3),
    [sortedResources]
  );
  const startHereKeys = useMemo(
    () => new Set(startHere.map((r) => r.key)),
    [startHere]
  );
  const mainResources = useMemo(
    () => sortedResources.filter((r) => !startHereKeys.has(r.key)),
    [sortedResources, startHereKeys]
  );

  const handleResourceClick = (resourceTitle: string) => {
    window.dispatchEvent(
      new CustomEvent("analytics", {
        detail: { event: "resource_click", resource: resourceTitle },
      })
    );
  };

  const resourceListSchema = useMemo(
    () => ({
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: `${t("resourcesPage.hero.title")} ${t("resourcesPage.hero.titleHighlight")}`,
      url: localizedUrl("/resources"),
      itemListOrder: "Unordered",
      itemListElement: resources.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.title,
        description: item.description,
        url: localizedUrl("/resources"),
      })),
    }),
    [resources]
  );

  const baseJsonLd = useMemo(
    () => [
      orgJsonLd(),
      websiteJsonLd(),
      breadcrumbJsonLd([
        { name: "Home", url: siteUrl },
        { name: "Resources", url: `${siteUrl}/resources` },
      ]),
    ],
    [t]
  );

  return (
    <>
      <SeoHead
        title={t("resourcesPage.seo.title")}
        description={t("resourcesPage.seo.description")}
        canonicalPath="/resources"
        alternates={buildAlternates("/resources")}
        lang={i18n.language}
        jsonLd={[...baseJsonLd, resourceListSchema]}
      />

      <SkipLink />
      <Navbar onBookingClick={() => setBookingOpen(true)} />

      <main id="main-content" className="page-main min-h-screen">
        {/* Hero */}
        <section className="section-y bg-gradient-hero relative overflow-hidden">
          
          <div className="container mx-auto px-4 lg:px-6 relative">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6 min-h-[44px] focus:outline-none focus:ring-2 focus:ring-ring rounded-lg px-2 -ml-2"
            >
              <ArrowLeft className="w-4 h-4" />
              {t("resourcesPage.hero.backToHome")}
            </Link>
            
            <div className="grid lg:grid-cols-[1fr,420px] gap-10 lg:gap-16 items-start">
              {/* Left Column - Content */}
              <div className="space-y-8">
                {/* Title + Subtitle */}
                <div className="space-y-4">
                  <h1 className="display-1">
                    {t("resourcesPage.hero.title")} {t("resourcesPage.hero.titleHighlight")}<span className="display-stop">.</span>
                  </h1>
                  <p className="text-lg text-muted-foreground max-w-xl leading-relaxed">
                    {t("resourcesPage.hero.subtitle")}
                  </p>
                  <p className="eyebrow">
                    <span className="h-[7px] w-[7px] shrink-0 self-center bg-primary" aria-hidden="true" />
                    <span>{t("resourcesPage.hero.onRequest")}</span>
                  </p>
                </div>

                {/* What you'll find here - 4 bullets */}
                <div className="space-y-3">
                  <p className="eyebrow">
                    {t("resourcesPage.whatYouFind.title")}
                  </p>
                  <div className="grid grid-cols-1 xs:grid-cols-2 gap-3">
                    <div className="flex items-center gap-3 border-t border-border py-3">
                      <div className="icon-tile icon-tile-outline h-9 w-9">
                        <BookOpen className="w-4 h-4 text-secondary" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">{t("resourcesPage.whatYouFind.playbooks.title")}</p>
                        <p className="text-xs text-muted-foreground">{t("resourcesPage.whatYouFind.playbooks.description")}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 border-t border-border py-3">
                      <div className="icon-tile icon-tile-outline h-9 w-9">
                        <LayoutTemplate className="w-4 h-4 text-secondary" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">{t("resourcesPage.whatYouFind.templates.title")}</p>
                        <p className="text-xs text-muted-foreground">{t("resourcesPage.whatYouFind.templates.description")}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 border-t border-border py-3">
                      <div className="icon-tile icon-tile-outline h-9 w-9">
                        <ListChecks className="w-4 h-4 text-secondary" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">{t("resourcesPage.whatYouFind.checklists.title")}</p>
                        <p className="text-xs text-muted-foreground">{t("resourcesPage.whatYouFind.checklists.description")}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 border-t border-border py-3">
                      <div className="icon-tile icon-tile-outline h-9 w-9">
                        <Workflow className="w-4 h-4 text-secondary" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">{t("resourcesPage.whatYouFind.examples.title")}</p>
                        <p className="text-xs text-muted-foreground">{t("resourcesPage.whatYouFind.examples.description")}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Featured this month */}
                {startHere.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Star className="w-4 h-4 text-primary" />
                      <p className="text-sm font-semibold text-foreground">{t("resourcesPage.featured.title")}</p>
                    </div>
                    {(() => {
                      const featured = startHere[0];
                      const FeaturedIcon = featured.icon;
                      return (
                        <a
                          href={featured.href}
                          onClick={() => handleResourceClick(featured.title)}
                          className="group flex items-start gap-4 p-4 rounded-2xl bg-card border border-border hover:border-primary/30 transition-all"
                        >
                          <div className="p-3 rounded-xl bg-primary/10 group-hover:bg-primary/15 transition-colors shrink-0">
                            <FeaturedIcon className="w-5 h-5 text-primary" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-xs font-semibold text-accent-strong bg-primary/10 px-2 py-0.5">
                                {featured.translatedType}
                              </span>
                              {featured.timeToComplete && (
                                <span className="text-xs text-muted-foreground flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {featured.timeToComplete}
                                </span>
                              )}
                            </div>
                            <h2 className="text-base font-bold text-foreground group-hover:text-primary transition-colors mb-1">
                              {featured.title}
                            </h2>
                            <p className="text-sm text-muted-foreground line-clamp-2">
                              {featured.description}
                            </p>
                          </div>
                          <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
                        </a>
                      );
                    })()}
                  </div>
                )}
              </div>

              {/* Right Column - Enhanced Newsletter Card */}
              <div className="lg:hidden mt-8">
                {/* Mobile: compact inline version */}
                <ResourcesNewsletterCardMobile />
              </div>
              <div className="hidden lg:block">
                {/* Desktop: full card */}
                <ResourcesNewsletterCard />
              </div>
            </div>
          </div>
        </section>

        {/* Filters */}
        <section className="py-8 border-b border-border bg-background/95 backdrop-blur lg:sticky lg:top-16 lg:z-10">
          <div className="container mx-auto px-4 lg:px-6">
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
                <div className="flex flex-col gap-1.5 w-full md:max-w-md">
                  <label htmlFor="resources-search" className="text-sm font-medium text-foreground sr-only md:not-sr-only">
                    {t("resourcesPage.filters.searchLabel")}
                  </label>
                  <div className="relative w-full">
                    <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input
                      id="resources-search"
                      type="search"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder={t("resourcesPage.filters.searchPlaceholder")}
                      className="w-full pl-10 pr-3 py-3 rounded-xl border border-border bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-secondary min-h-[44px]"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-3 justify-between md:justify-end w-full md:w-auto">
                  <div
                    className="text-sm text-muted-foreground"
                    aria-live="polite"
                  >
                    {t("resourcesPage.filters.resultsCount", { count: sortedResources.length })}
                  </div>
                  <label className="flex items-center gap-2 text-sm text-foreground">
                    {t("resourcesPage.filters.sortLabel")}
                    <select
                      value={sortOption}
                      onChange={(e) => setSortOption(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-border bg-card text-sm min-h-[36px]"
                    >
                      <option value="featured">{t("resourcesPage.filters.sortFeatured")}</option>
                      <option value="useful">{t("resourcesPage.filters.sortUseful")}</option>
                    </select>
                  </label>
                </div>
              </div>

              <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1 -mx-1 px-1 scroll-smooth">
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setActiveCategory(cat.id as CategoryKey)}
                    aria-pressed={activeCategory === cat.id}
                    className={`px-4 py-2 border font-mono text-xs font-medium uppercase tracking-[0.06em] whitespace-nowrap transition-colors min-h-[44px] ${
                      activeCategory === cat.id
                        ? "border-secondary bg-secondary text-secondary-foreground"
                        : "border-input text-muted-foreground hover:border-foreground hover:text-foreground"
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Resources Grid */}
        <section className="section-y">
          <div className="container mx-auto px-4 lg:px-6">
            {/* Said once, above the list: nothing here is a download. */}
            <p className="mb-8 flex items-start gap-2.5 text-sm font-medium text-foreground">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" aria-hidden="true" />
              {t("resourcesPage.listNote")}
            </p>
            {startHere.length > 0 && (
              <div className="mb-10">
                <SectionHeader index="01" label={t("resourcesPage.startHere.title")} className="mb-8" />
                <div className="grid md:grid-cols-3 gap-6">
                  {startHere.map((resource) => (
                    <div
                      key={resource.key}
                      className="group p-6 bg-card border border-border transition-colors duration-300 hover:border-foreground"
                    >
                      <div className="flex items-center justify-between mb-4">
                        <div className="p-3 rounded-xl bg-muted group-hover:bg-accent/20 transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center">
                          <resource.icon className="w-5 h-5 text-secondary group-hover:text-accent transition-colors" />
                        </div>
                        <span className="tag tag-accent">
                          {t("resourcesPage.featured.badge")}
                        </span>
                      </div>
                      <h2 className="font-display text-xl font-bold tracking-tight text-foreground mb-2">
                        {resource.title}
                      </h2>
                      <p className="text-sm text-muted-foreground mb-4">
                        {resource.description}
                      </p>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground mb-4">
                        <span className="tag tag-muted">
                          {resource.translatedType}
                        </span>
                        {resource.timeToComplete && (
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {resource.timeToComplete}
                          </span>
                        )}
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        asChild
                        className="min-h-[40px] w-full"
                        onClick={() => handleResourceClick(resource.title)}
                      >
                        <a
                          href={resource.href}
                          aria-label={`${resource.ctaLabel}, ${resource.title}`}
                        >
                          {resource.ctaLabel}
                          <ArrowRight className="w-4 h-4 ml-2" />
                        </a>
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <SectionHeader index={startHere.length > 0 ? "02" : "01"} label={t("sectionLabels.library")} className="mb-8" />
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mb-16">
              {mainResources.map((resource) => (
                <div
                  key={resource.key}
                  className="group p-6 bg-card border border-border transition-colors duration-300 hover:border-foreground"
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 rounded-xl bg-muted group-hover:bg-accent/20 transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center">
                      <resource.icon className="w-5 h-5 text-secondary group-hover:text-accent transition-colors" />
                    </div>
                    <div className="flex items-center gap-2">
                      {resource.featured && (
                        <span className="tag tag-accent">
                          {t("resourcesPage.featured.badge")}
                        </span>
                      )}
                      <span className="tag tag-muted">
                        {resource.translatedType}
                      </span>
                    </div>
                  </div>
                  <h2 className="font-display text-xl font-bold tracking-tight text-foreground mb-2">
                    {resource.title}
                  </h2>
                  <p className="text-sm text-muted-foreground mb-4">
                    {resource.description}
                  </p>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground mb-4">
                    {resource.timeToComplete && (
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {resource.timeToComplete}
                      </span>
                    )}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    asChild
                    className="min-h-[40px] w-full"
                    onClick={() => handleResourceClick(resource.title)}
                  >
                    <a
                      href={resource.href}
                      aria-label={`${resource.ctaLabel}, ${resource.title}`}
                    >
                      {resource.ctaLabel}
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </a>
                  </Button>
                </div>
              ))}
            </div>

            {sortedResources.length === 0 && (
              <div className="p-8 border border-border rounded-2xl bg-card text-center text-muted-foreground">
                <p className="font-semibold text-foreground mb-2">
                  {t("resourcesPage.empty.title")}
                </p>
                <p className="text-sm">
                  {t("resourcesPage.empty.subtitle")}
                </p>
              </div>
            )}

            {/* Request custom */}
            <div className="row-top text-center pt-10">
              <h2 className="text-lg font-bold text-foreground mb-2">
                {t("resourcesPage.customRequest.title")}
              </h2>
              <p className="text-sm text-muted-foreground mb-4">
                {t("resourcesPage.customRequest.subtitle")}
              </p>
              {/* A mailto, like every resource card: the button says "request", so it
                  opens a request, not the call form. */}
              <Button variant="hero" asChild>
                <a href={mailto(t("resourcesPage.customRequest.mailSubject"))}>
                  {t("resourcesPage.customRequest.cta")}
                </a>
              </Button>
            </div>
          </div>
        </section>

        {/* CTA */}
      </main>

      <Footer />
      <CookieConsent />
      <BookingModal
        isOpen={bookingOpen}
        onClose={() => setBookingOpen(false)}
      />
    </>
  );
}

/**
 * Enhanced Newsletter Card for Resources page
 * Premium design with value prop, benefits list, trust signals
 */
function ResourcesNewsletterCard() {
  const { t } = useTranslation();
  const formId = useId();
  const emailId = `${formId}-email`;
  const consentId = `${formId}-consent`;
  const errorId = `${formId}-error`;

  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  const validateEmail = (value: string) => {
    if (!value.trim()) return t("resourcesPage.newsletter.errorRequired");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) return t("resourcesPage.newsletter.errorInvalid");
    return null;
  };
  // Derived, so the message follows the values: it names the email first, then
  // the consent box, and disappears once both are fine.
  const emailError = touched ? validateEmail(email) : null;
  const consentError = touched && !emailError && !consent ? t("resourcesPage.newsletter.errorConsent") : null;
  const error = emailError ?? consentError ?? serverError;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    setServerError(null);

    if (validateEmail(email)) {
      document.getElementById(emailId)?.focus();
      return;
    }
    if (!consent) {
      document.getElementById(consentId)?.focus();
      return;
    }

    setIsLoading(true);

    // Analytics
    window.dispatchEvent(
      new CustomEvent("analytics", {
        detail: {
          event: "newsletter_form_submit",
          placement: "resources-hero",
          hasConsent: consent,
        },
      })
    );

    const result = await submitLead({
      type: "newsletter",
      email: email.trim(),
      consent,
      source: "resources-hero",
    });

    if (result.ok) {
      setIsSuccess(true);
      window.dispatchEvent(
        new CustomEvent("analytics", {
          detail: { event: "newsletter_form_success", placement: "resources-hero" },
        })
      );
    } else {
      setServerError(t("resourcesPage.newsletter.errorGeneric"));
    }

    setIsLoading(false);
  };

  const handleReset = () => {
    setEmail("");
    setConsent(false);
    setIsSuccess(false);
    setServerError(null);
    setTouched(false);
  };

  // Success state
  if (isSuccess) {
    return (
      <div className="p-6 rounded-2xl bg-card border border-border">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-full bg-green-100 flex items-center justify-center">
            <CheckCircle className="w-6 h-6 text-green-600" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-foreground mb-1">{t("resourcesPage.newsletter.successTitle")}</h2>
            <p className="text-sm text-muted-foreground">
              {t("resourcesPage.newsletter.successSubtitle")}
            </p>
          </div>
          <button
            onClick={handleReset}
            className="text-sm text-secondary hover:underline focus:outline-none focus:ring-2 focus:ring-ring rounded-sm px-2"
          >
            {t("resourcesPage.newsletter.successReset")}
          </button>
        </div>
      </div>
    );
  }

  const benefits = t("resourcesPage.newsletter.benefits", { returnObjects: true }) as string[];

  return (
    <div className="p-6 rounded-2xl bg-card border border-border space-y-5">
      {/* Header */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Mail className="w-5 h-5 text-primary" />
          <h2 className="text-lg font-bold text-foreground">{t("resourcesPage.newsletter.title")}</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          {t("resourcesPage.newsletter.subtitle")}
        </p>
      </div>

      {/* What you'll get - 3 benefits */}
      <ul className="space-y-2.5">
        {benefits.map((benefit, index) => (
          <li key={index} className="flex items-start gap-3 text-sm">
            <CheckCircle className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
            <span className="text-foreground">{benefit}</span>
          </li>
        ))}
      </ul>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {/* Email field with visible label */}
        <div className="space-y-1.5">
          <label htmlFor={emailId} className="block text-sm font-medium text-foreground">
            {t("resourcesPage.newsletter.emailLabel")}
          </label>
          <input
            id={emailId}
            type="email"
            value={email}
            autoComplete="email"
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t("resourcesPage.newsletter.emailPlaceholder")}
            disabled={isLoading}
            aria-invalid={emailError ? true : undefined}
            aria-describedby={emailError ? errorId : undefined}
            className={`w-full px-4 py-3 rounded-xl border text-foreground placeholder:text-muted-foreground bg-muted focus:outline-none focus:ring-2 focus:ring-secondary focus:border-transparent disabled:opacity-50 min-h-[44px] ${
              emailError ? "border-destructive" : "border-border"
            }`}
          />
        </div>

        {/* Consent checkbox with clickable label */}
        <div className="flex flex-row items-start gap-3">
          <input
            id={consentId}
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            aria-invalid={consentError ? true : undefined}
            aria-describedby={consentError ? errorId : undefined}
            disabled={isLoading}
            className="mt-0.5 shrink-0 w-4 h-4 rounded-sm border-border bg-muted text-primary focus:ring-2 focus:ring-secondary focus:ring-offset-0 disabled:opacity-50"
          />
          <label htmlFor={consentId} className="text-xs text-muted-foreground leading-relaxed cursor-pointer">
            {t("resourcesPage.newsletter.consent")}{" "}
            <Link to="/privacy" className="underline underline-offset-2 hover:text-foreground">
              {t("resourcesPage.newsletter.privacyLink")}
            </Link>
          </label>
        </div>

        {/* Error message (text, not color-only) */}
        {error && (
          <div
            id={errorId}
            role="alert"
            className="flex items-start gap-2 text-sm text-destructive"
          >
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Submit button */}
        <Button
          type="submit"
          variant="hero"
          size="default"
          disabled={isLoading}
          className="w-full min-h-[44px] gap-2"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{t("resourcesPage.newsletter.submitting")}</span>
            </>
          ) : (
            <>
              <span>{t("resourcesPage.newsletter.submit")}</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </Button>
      </form>

      {/* Trust line */}
      <p className="text-xs text-muted-foreground text-center">
        {t("resourcesPage.newsletter.trustLine")}
      </p>
    </div>
  );
}

/**
 * Compact Mobile Newsletter Card for Resources page
 * Inline horizontal layout optimised for mobile screens
 */
function ResourcesNewsletterCardMobile() {
  const { t } = useTranslation();
  const formId = useId();
  const emailId = `${formId}-email-mobile`;

  const consentId = `${formId}-consent-mobile`;
  const errorId = `${formId}-error-mobile`;

  const [email, setEmail] = useState("");
  // This card used to collect an email with NO consent record, while its
  // desktop twin and the footer both required one.
  const [consent, setConsent] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  const validateEmail = (value: string) => {
    if (!value.trim()) return t("resourcesPage.newsletter.errorRequiredShort");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) return t("resourcesPage.newsletter.errorInvalidShort");
    return null;
  };
  const emailError = touched ? validateEmail(email) : null;
  const consentError = touched && !emailError && !consent ? t("resourcesPage.newsletter.errorConsent") : null;
  const error = emailError ?? consentError ?? serverError;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    setServerError(null);

    if (validateEmail(email)) {
      document.getElementById(emailId)?.focus();
      return;
    }
    if (!consent) {
      document.getElementById(consentId)?.focus();
      return;
    }

    setIsLoading(true);

    window.dispatchEvent(
      new CustomEvent("analytics", {
        detail: { event: "newsletter_form_submit", placement: "resources-hero-mobile" },
      })
    );

    const result = await submitLead({
      type: "newsletter",
      email: email.trim(),
      consent,
      source: "resources-hero-mobile",
    });

    if (result.ok) {
      setIsSuccess(true);
    } else {
      setServerError(t("resourcesPage.newsletter.errorRetry"));
    }

    setIsLoading(false);
  };

  if (isSuccess) {
    return (
      <div className="p-4 rounded-xl bg-card border border-border flex items-center gap-3">
        <div className="p-2 rounded-full bg-green-100 shrink-0">
          <CheckCircle className="w-5 h-5 text-green-600" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">{t("resourcesPage.newsletter.mobileSuccessTitle")}</p>
          <p className="text-xs text-muted-foreground"><FlowText text={t("resourcesPage.newsletter.mobileSuccessSubtitle")} /></p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 rounded-xl bg-card border border-border space-y-3">
      <div className="flex items-center gap-2">
        <Mail className="w-4 h-4 text-primary shrink-0" />
        <p className="text-sm font-semibold text-foreground">{t("resourcesPage.newsletter.mobileTitle")}</p>
      </div>
      
      <form onSubmit={handleSubmit} className="space-y-3" noValidate>
        <div className="flex gap-2">
          <div className="flex-1 min-w-0">
            <label htmlFor={emailId} className="sr-only">{t("resourcesPage.newsletter.emailLabel")}</label>
            <input
              id={emailId}
              type="email"
              value={email}
              autoComplete="email"
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t("resourcesPage.newsletter.emailPlaceholder")}
              disabled={isLoading}
              aria-invalid={emailError ? true : undefined}
              aria-describedby={emailError ? errorId : undefined}
              className={`w-full px-3 py-2.5 rounded-lg border text-sm bg-muted placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-secondary min-h-[44px] ${
                emailError ? "border-destructive" : "border-border"
              }`}
            />
          </div>
          <Button
            type="submit"
            variant="hero"
            size="default"
            disabled={isLoading}
            aria-label={t("resourcesPage.newsletter.submit")}
            className="min-h-[44px] px-4 shrink-0"
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <ArrowRight className="w-4 h-4" aria-hidden="true" />}
          </Button>
        </div>
        
        {/* Consent is required here now, matching the desktop card and the
            footer form. This card previously collected an email with no
            consent record at all. */}
        <div className="flex flex-row items-start gap-2">
          <input
            id={consentId}
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            aria-invalid={consentError ? true : undefined}
            aria-describedby={consentError ? errorId : undefined}
            disabled={isLoading}
            className="mt-0.5 w-4 h-4 shrink-0 rounded-sm border-border bg-muted text-primary focus:ring-2 focus:ring-secondary focus:ring-offset-0 disabled:opacity-50"
          />
          <label htmlFor={consentId} className="text-xs text-muted-foreground leading-relaxed cursor-pointer">
            {t("resourcesPage.newsletter.consent")}{" "}
            <Link to="/privacy" className="underline underline-offset-2 hover:text-foreground">
              {t("resourcesPage.newsletter.privacyLink")}
            </Link>
          </label>
        </div>

        {error && (
          <p
            id={errorId}
            role="alert"
            className="text-xs text-destructive flex items-center gap-1"
          >
            <AlertCircle className="w-3 h-3" />
            {error}
          </p>
        )}
        
        <p className="text-xs text-muted-foreground">
          {t("resourcesPage.newsletter.trustLine")}
        </p>
      </form>
    </div>
  );
}
