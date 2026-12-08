import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import type React from "react";
import { SiteLink as Link } from "@/components/SiteLink";
import { useTranslation } from "react-i18next";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { CookieConsent } from "@/components/CookieConsent";
import { RequestModal } from "@/components/RequestModal";
import { AutomationQuickView, toolLabel } from "@/components/AutomationQuickView";
import { SkipLink } from "@/components/SkipLink";
import { Button } from "@/components/ui/button";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { FlowText } from "@/components/ui/flow-text";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ArrowRight,
  Search,
  Clock,
  Zap,
  ArrowLeft,
  ChevronDown,
  SlidersHorizontal,
  Eye,
} from "lucide-react";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { SeoHead, buildAlternates, siteUrl } from "@/components/SeoHead";
import { breadcrumbJsonLd, orgJsonLd, websiteJsonLd, faqJsonLd, localizedUrl } from "@/seo/jsonld";

const categoryKeys = ["all", "sales", "ops", "support", "finance", "knowledge"] as const;

const industryKeys = ["all", "b2b", "b2c", "saas", "services", "retail"] as const;

const tools = [
  "HubSpot",
  "Salesforce",
  "Slack",
  "Google Workspace",
  "Microsoft 365",
  "Notion",
  "Zendesk",
  "Xero",
  "Zapier/Make",
];

const sortOptionKeys = ["impact", "fastest", "popular", "newest"] as const;

// Automation metadata (non-translatable fields)
const automationKeys = [
  {
    key: "leadToMeeting",
    category: "Sales",
    tools: ["HubSpot", "Slack", "Calendly", "Webhook"],
    delivery: "sprint",
    deliveryWeeksMin: 2,
    deliveryWeeksMax: 2,
    impactScore: 9,
    popularityScore: 10,
    createdAt: "2025-01-05",
    industry: "B2B / SaaS",
  },
  {
    key: "aiSupportTriage",
    category: "Support",
    tools: ["Zendesk (or Gmail)", "Slack", "OpenAI", "Notion (KB)"],
    delivery: "build",
    deliveryWeeksMin: 4,
    deliveryWeeksMax: 6,
    impactScore: 9,
    popularityScore: 9,
    createdAt: "2025-01-06",
    industry: "SaaS / Services",
  },
  {
    key: "stripeDunning",
    category: "Finance",
    tools: ["Stripe", "HubSpot", "Gmail", "Slack", "Google Sheets"],
    delivery: "sprint",
    deliveryWeeksMin: 2,
    deliveryWeeksMax: 2,
    impactScore: 9,
    popularityScore: 9,
    createdAt: "2025-01-07",
    industry: "SaaS / E-commerce",
  },
  {
    key: "shopifyFulfillment",
    category: "Ops",
    tools: ["Shopify", "Slack", "Google Sheets (or Airtable)", "Gmail"],
    delivery: "sprint",
    deliveryWeeksMin: 2,
    deliveryWeeksMax: 2,
    impactScore: 8,
    popularityScore: 8,
    createdAt: "2025-01-08",
    industry: "Retail / E-commerce",
  },
  {
    key: "invoiceReminder",
    category: "Finance",
    tools: ["Stripe (or Xero)", "Gmail", "Slack", "Google Sheets"],
    delivery: "sprint",
    deliveryWeeksMin: 2,
    deliveryWeeksMax: 2,
    impactScore: 8,
    popularityScore: 8,
    createdAt: "2025-01-09",
    industry: "Services / B2B",
  },
  {
    key: "recruitmentPipeline",
    category: "Ops",
    tools: ["Typeform (or Webform)", "Notion", "Calendly", "Google Calendar", "Slack", "Gmail"],
    delivery: "sprint",
    deliveryWeeksMin: 2,
    deliveryWeeksMax: 2,
    impactScore: 7,
    popularityScore: 7,
    createdAt: "2025-01-10",
    industry: "Startups / SMEs",
  },
  {
    key: "salesHandoff",
    category: "Ops",
    tools: ["HubSpot", "Notion (or Asana)", "Slack", "Gmail", "Calendly"],
    delivery: "sprint",
    deliveryWeeksMin: 2,
    deliveryWeeksMax: 2,
    impactScore: 8,
    popularityScore: 8,
    createdAt: "2025-01-11",
    industry: "B2B / SaaS",
  },
  {
    key: "demoQualification",
    category: "Sales",
    tools: ["HubSpot", "Slack", "Calendly", "Gmail", "Webhook"],
    delivery: "sprint",
    deliveryWeeksMin: 2,
    deliveryWeeksMax: 2,
    impactScore: 9,
    popularityScore: 9,
    createdAt: "2025-01-12",
    industry: "B2B / Agencies",
  },
  {
    key: "execOpsDigest",
    category: "Ops",
    tools: ["Google Sheets", "Slack", "Gmail", "HubSpot (optional)", "Asana/Jira (optional)"],
    delivery: "sprint",
    deliveryWeeksMin: 2,
    deliveryWeeksMax: 2,
    impactScore: 7,
    popularityScore: 7,
    createdAt: "2025-01-13",
    industry: "Startups / SMEs",
  },
  {
    key: "aiKnowledgeBase",
    category: "Knowledge",
    tools: ["Notion", "Zendesk (or Gmail)", "OpenAI", "Slack"],
    delivery: "build",
    deliveryWeeksMin: 4,
    deliveryWeeksMax: 6,
    impactScore: 8,
    popularityScore: 7,
    createdAt: "2025-01-14",
    industry: "SaaS / Services",
  },
] as const;

// Type for resolved automation with translations
interface Automation {
  key: string;
  title: string;
  category: string;
  outcome: string;
  problem: string;
  steps: string[];
  tools: string[];
  kpi: string;
  deliveryTime: string;
  delivery: string;
  deliveryWeeksMin: number;
  deliveryWeeksMax: number;
  impactScore: number;
  popularityScore: number;
  createdAt: string;
  industry: string;
  industryKey: string;
  categoryLabel: string;
}

export default function AutomationsPage() {
  const { t, i18n } = useTranslation();
  const [isLoading, setIsLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedTools, setSelectedTools] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState("popular");
  const [searchQuery, setSearchQuery] = useState("");
  const [requestOpen, setRequestOpen] = useState(false);
  const [selectedAutomation, setSelectedAutomation] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [quickViewAutomation, setQuickViewAutomation] = useState<Automation | null>(null);
  const [selectedDelivery, setSelectedDelivery] = useState<string>("");
  const [selectedIndustry, setSelectedIndustry] = useState("all");
  // The card control that opened the quick view: focus returns there when the
  // request form opened from inside the quick view is closed.
  const quickViewTrigger = useRef<HTMLElement | null>(null);

  // Resolve automation translations
  const automations: Automation[] = useMemo(() => {
    return automationKeys.map((item) => ({
      key: item.key,
      title: t(`automationsPage.items.${item.key}.title`),
      category: item.category,
      categoryLabel: t(`automationsPage.categories.${item.category.toLowerCase()}`),
      outcome: t(`automationsPage.items.${item.key}.outcome`),
      problem: t(`automationsPage.items.${item.key}.problem`),
      steps: t(`automationsPage.items.${item.key}.steps`, { returnObjects: true }) as string[],
      tools: [...item.tools],
      kpi: t(`automationsPage.items.${item.key}.kpi`),
      // "10 business days" for workflows that fit an AI Ops Sprint, "4 to 6 weeks"
      // for those that need an Automation Build. Same wording as the offer pages.
      deliveryTime: t(`automationsPage.delivery.${item.delivery}`),
      delivery: item.delivery,
      deliveryWeeksMin: item.deliveryWeeksMin,
      deliveryWeeksMax: item.deliveryWeeksMax,
      impactScore: item.impactScore,
      popularityScore: item.popularityScore,
      createdAt: item.createdAt,
      industry: t(`automationsPage.items.${item.key}.industry`, { defaultValue: item.industry }),
      industryKey: item.industry,
    }));
  }, [t]);

  // Simulated load - in production this would be data fetching
  useEffect(() => {
    const timer = setTimeout(() => setIsLoading(false), 600);
    return () => clearTimeout(timer);
  }, []);

  const filteredAndSorted = useMemo(() => {
    let results = automations;

    // Search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      results = results.filter(
        (a) =>
          a.title.toLowerCase().includes(query) ||
          a.outcome.toLowerCase().includes(query) ||
          a.problem.toLowerCase().includes(query) ||
          a.tools.some((t) => t.toLowerCase().includes(query))
      );
    }

    // Category filter
    if (selectedCategory !== "all") {
      // Map internal key to display value for comparison
      const displayCategory = selectedCategory.charAt(0).toUpperCase() + selectedCategory.slice(1);
      results = results.filter((a) => a.category === displayCategory || a.category.toLowerCase() === selectedCategory);
    }

    // Tools filter
    if (selectedTools.length > 0) {
      results = results.filter((a) =>
        selectedTools.some((tool) => a.tools.includes(tool))
      );
    }

    // Delivery filter (by week range)
    if (selectedDelivery) {
      results = results.filter((a) => a.delivery === selectedDelivery);
    }

    // Industry filter
    if (selectedIndustry !== "all") {
      results = results.filter((a) => (a.industryKey ?? "").toLowerCase().includes(selectedIndustry));
    }

    // Sort
    results = [...results].sort((a, b) => {
      switch (sortBy) {
        case "impact":
          return b.impactScore - a.impactScore;
        case "fastest":
          return (a.deliveryWeeksMin ?? 99) - (b.deliveryWeeksMin ?? 99);
        case "newest":
          return (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
        case "popular":
        default:
          return b.popularityScore - a.popularityScore;
      }
    });

    return results;
  }, [
    automations,
    selectedCategory,
    selectedTools,
    sortBy,
    searchQuery,
    selectedDelivery,
    selectedIndustry,
  ]);

  const handleRequestBuild = (title: string) => {
    setSelectedAutomation(title);
    setQuickViewAutomation(null); // Close quick view if open
    setRequestOpen(true);
    window.dispatchEvent(
      new CustomEvent("analytics", {
        detail: { event: "automation_request", automation: title },
      })
    );
  };

  const handleQuickView = (automation: Automation) => {
    const active = document.activeElement;
    quickViewTrigger.current = active instanceof HTMLElement && active !== document.body ? active : null;
    setQuickViewAutomation(automation);
    window.dispatchEvent(
      new CustomEvent("analytics", {
        detail: { event: "automation_quickview", automation: automation.title },
      })
    );
  };

  const toggleTool = (tool: string) => {
    setSelectedTools((prev) =>
      prev.includes(tool) ? prev.filter((t) => t !== tool) : [...prev, tool]
    );
  };

  const clearAll = useCallback(() => {
    setSelectedTools([]);
    setSelectedCategory("all");
    setSelectedDelivery("");
    setSelectedIndustry("all");
    setSearchQuery("");
  }, []);

  const hasActiveFilters = useMemo(
    () =>
      selectedCategory !== "all" ||
      selectedTools.length > 0 ||
      Boolean(selectedDelivery) ||
      selectedIndustry !== "all" ||
      Boolean(searchQuery.trim()),
    [
      selectedCategory,
      selectedTools,
      selectedDelivery,
      selectedIndustry,
      searchQuery,
    ]
  );

  const automationListSchema = useMemo(
    () => ({
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: t("automationsPage.title") + " " + t("automationsPage.titleHighlight"),
      itemListOrder: "Unordered",
      itemListElement: automations.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.title,
        description: item.outcome,
        url: localizedUrl(`/automations#${item.key}`),
      })),
    }),
    [automations, t]
  );

  const faqItems = t("automationsPage.faq.items", { returnObjects: true }) as { q: string; a: string }[];

  const baseJsonLd = useMemo(
    () => [
      orgJsonLd(),
      websiteJsonLd(),
      breadcrumbJsonLd([
        { name: "Home", url: siteUrl },
        // Short breadcrumb label (the meta title is now a long keyword phrase).
        { name: "Automations", url: `${siteUrl}/automations` },
      ]),
      ...(Array.isArray(faqItems) && faqItems.length
        ? [faqJsonLd(faqItems.map((f) => ({ question: f.q, answer: f.a })))]
        : []),
    ],
    [t, faqItems]
  );

  return (
    <>
      <SkipLink />
      <SeoHead
        title={t("automationsPage.metaTitle")}
        description={t("automationsPage.metaDescription")}
        canonicalPath="/automations"
        alternates={buildAlternates("/automations")}
        lang={i18n.language}
        jsonLd={[...baseJsonLd, automationListSchema]}
      />

      <Navbar onBookingClick={() => { setSelectedAutomation(""); setRequestOpen(true); }} />

      <main id="main-content" className="page-main min-h-screen">
        {/* Hero */}
        <section className="section-y hero-tight bg-gradient-hero">
          <div className="container mx-auto px-4 lg:px-6">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6 min-h-[44px] focus:outline-none focus:ring-2 focus:ring-ring rounded-lg px-2 -ml-2"
            >
              <ArrowLeft className="w-4 h-4" />
              {t("automationsPage.backToHome")}
            </Link>
            {/* Title on the left, the note and the links on the right from 1024px,
                so the hero fills its width instead of leaving the right half empty. */}
            <div className="grid gap-x-12 gap-y-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-end">
            <h1 className="display-1">
              {t("automationsPage.title")} {t("automationsPage.titleHighlight")}<span className="display-stop">.</span>
            </h1>
            <div className="min-w-0 lg:pb-2">
            <p className="eyebrow eyebrow-accent mb-3">
              <span className="h-[7px] w-[7px] shrink-0 self-center bg-primary" aria-hidden="true" />
              <span>{t("automationsPage.exampleNote")}</span>
            </p>
            <p className="text-lg text-muted-foreground max-w-2xl">
              {t("automationsPage.subtitle")}
            </p>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground mt-3">
              <Link to="/works" className="text-secondary hover:underline">
                {t("automationsPage.worksLink")}
              </Link>
              <Link to="/trust" className="text-secondary hover:underline">
                {t("trust.viewPage")}
              </Link>
            </div>
            </div>
            </div>
          </div>
        </section>

        {/* Search + Filters */}
        <section className="py-4 border-b border-border bg-card sticky top-[60px] md:top-[72px] z-40">
          <div className="container mx-auto px-4 lg:px-6 space-y-4">
            {/* Search + Sort row */}
            <div className="flex flex-col md:flex-row md:items-center md:gap-4">
              <div className="relative flex-1">
                <Search
                  className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  placeholder={t("automationsPage.searchPlaceholder")}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 rounded-xl bg-muted border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring min-h-[48px]"
                  aria-label={t("automationsPage.searchPlaceholder")}
                />
              </div>
              <div className="mt-3 md:mt-0 flex items-center gap-2">
                <label
                  className="text-sm text-foreground"
                  htmlFor="sort-select"
                >
                  {t("automationsPage.sort")}
                </label>
                <select
                  id="sort-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-border bg-muted text-sm min-h-[40px]"
                >
                  {sortOptionKeys.map((opt) => (
                    <option key={opt} value={opt}>
                      {t(`automationsPage.sortOptions.${opt}`)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Category chips + filter toggle */}
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 overflow-x-auto pb-1 flex-1 scrollbar-hide scroll-smooth snap-x snap-mandatory -mx-1 px-1">
                {categoryKeys.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-4 py-2 border font-mono text-xs font-medium uppercase tracking-[0.06em] whitespace-nowrap transition-colors min-h-[44px] snap-start focus:outline-none focus:ring-2 focus:ring-ring ${
                      selectedCategory === cat
                        ? "border-secondary bg-secondary text-secondary-foreground"
                        : "border-input text-muted-foreground hover:border-foreground hover:text-foreground"
                    }`}
                    aria-pressed={selectedCategory === cat}
                    aria-current={selectedCategory === cat ? "true" : undefined}
                  >
                    {t(`automationsPage.categories.${cat}`)}
                  </button>
                ))}
              </div>

              <Drawer open={showFilters} onOpenChange={setShowFilters}>
                <DrawerTrigger asChild>
                  <button
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium min-h-[44px] transition-colors shrink-0 focus:outline-none focus:ring-2 focus:ring-ring ${
                      hasActiveFilters
                        ? "bg-accent text-accent-foreground"
                        : "bg-muted text-muted-foreground hover:bg-muted/80"
                    }`}
                    aria-expanded={showFilters}
                    aria-controls="filters-panel"
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                    {t("automationsPage.filters")}
                  </button>
                </DrawerTrigger>
                <DrawerContent
                  id="filters-panel"
                  className="max-h-[80vh] overflow-y-auto"
                >
                  <DrawerHeader>
                    <DrawerTitle>{t("automationsPage.filters")}</DrawerTitle>
                  </DrawerHeader>
                  <div className="px-6 pb-6 space-y-6">
                    <div>
                      <p className="text-sm font-semibold text-foreground mb-2">
                        {t("automationsPage.filterTools")}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {tools.map((tool) => (
                          <button
                            key={tool}
                            onClick={() => toggleTool(tool)}
                            className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors min-h-[44px] focus:outline-none focus:ring-2 focus:ring-ring ${
                              selectedTools.includes(tool)
                                ? "bg-accent text-accent-foreground"
                                : "bg-muted text-muted-foreground hover:bg-muted/80"
                            }`}
                            aria-pressed={selectedTools.includes(tool)}
                          >
                            {tool}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-foreground mb-2">
                        {t("automationsPage.filterDelivery")}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {["sprint", "build"].map((range) => {
                          const label = t(`automationsPage.delivery.${range}`);
                          return (
                            <button
                              key={range}
                              onClick={() =>
                                setSelectedDelivery(
                                  selectedDelivery === range ? "" : range
                                )
                              }
                              className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors min-h-[44px] focus:outline-none focus:ring-2 focus:ring-ring ${
                                selectedDelivery === range
                                  ? "bg-secondary text-secondary-foreground"
                                  : "bg-muted text-muted-foreground hover:bg-muted/80"
                              }`}
                              aria-pressed={selectedDelivery === range}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-foreground mb-2">
                        {t("automationsPage.filterIndustry")}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {industryKeys.map((ind) => (
                          <button
                            key={ind}
                            onClick={() => setSelectedIndustry(ind)}
                            className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors min-h-[44px] focus:outline-none focus:ring-2 focus:ring-ring ${
                              selectedIndustry === ind
                                ? "bg-secondary text-secondary-foreground"
                                : "bg-muted text-muted-foreground hover:bg-muted/80"
                            }`}
                            aria-pressed={selectedIndustry === ind}
                          >
                            {t(`automationsPage.industries.${ind}`)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <Button
                        variant="secondary"
                        onClick={() => setShowFilters(false)}
                        className="min-h-[44px]"
                      >
                        {t("automationsPage.close")}
                      </Button>
                      {hasActiveFilters && (
                        <Button
                          variant="ghost"
                          onClick={clearAll}
                          className="min-h-[44px] text-accent-strong"
                        >
                          {t("automationsPage.clearFilters")}
                        </Button>
                      )}
                    </div>
                  </div>
                </DrawerContent>
              </Drawer>
            </div>

            {/* Active filters summary */}
            {hasActiveFilters && (
              <div className="flex items-center flex-wrap gap-2 text-sm">
                {[
                  selectedCategory !== "all" && `${t("automationsPage.categories." + selectedCategory)}`,
                  selectedIndustry !== "all" && `${t("automationsPage.industries." + selectedIndustry)}`,
                  selectedDelivery &&
                    t(`automationsPage.delivery.${selectedDelivery}`),
                  ...selectedTools,
                  searchQuery && `"${searchQuery}"`,
                ]
                  .filter(Boolean)
                  .map((chip) => (
                    <span
                      key={chip as string}
                      className="tag min-h-[32px]"
                    >
                      {chip as string}
                    </span>
                  ))}
                <button
                  onClick={clearAll}
                  className="text-sm text-accent-strong hover:underline focus:outline-none focus:ring-2 focus:ring-ring rounded-sm px-2 min-h-[32px]"
                >
                  {t("automationsPage.clearAll")}
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Results count */}
        <div className="container mx-auto px-4 lg:px-6 pt-10 pb-6">
          <div className="section-header__label">
            <p className="eyebrow">
              <b>01</b>
              <span>{t("sectionLabels.catalogue")}</span>
            </p>
            <span className="section-header__rule" aria-hidden="true" />
          </div>
          <div className="eyebrow mt-4" aria-live="polite">
            {isLoading ? (
              <Skeleton className="h-4 w-32 inline-block" />
            ) : (
              <>
                {filteredAndSorted.length === 1 
                  ? t("automationsPage.resultsCount", { count: filteredAndSorted.length })
                  : t("automationsPage.resultsCountPlural", { count: filteredAndSorted.length })}
              </>
            )}
          </div>
        </div>

        {/* Grid */}
        <section className="pb-12 lg:pb-16">
          <div className="container mx-auto px-4 lg:px-6">
            {isLoading ? (
              /* Skeleton Grid */
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {Array.from({ length: 6 }).map((_, i) => (
                  <AutomationCardSkeleton key={i} />
                ))}
              </div>
            ) : filteredAndSorted.length === 0 ? (
              <div className="text-center py-16">
                <p className="text-lg text-muted-foreground mb-4">
                  {t("automationsPage.noResults")}
                </p>
                <Button
                  variant="outline"
                  onClick={clearAll}
                  className="min-h-[44px]"
                >
                  {t("automationsPage.clearFilters")}
                </Button>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredAndSorted.map((automation, index) => (
                  <AutomationCard
                    key={index}
                    automation={automation}
                    onRequest={() => handleRequestBuild(automation.title)}
                    onQuickView={() => handleQuickView(automation)}
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Newsletter Banner */}

        {/* FAQ — definitional + practical Q&A. Native <details> keeps answers in
            the DOM even when collapsed, so the FAQPage schema maps 1:1. */}
        <section className="section-y border-t border-border">
          <div className="container mx-auto px-4 lg:px-6 max-w-3xl">
            <SectionHeader
              index="02"
              label={t("sectionLabels.faq")}
              title={t("automationsPage.faq.heading")}
              aside={t("automationsPage.faq.intro")}
            />
            <div className="rows">
              {Array.isArray(faqItems) &&
                faqItems.map((item) => (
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

        {/* CTA */}
        <section className="section-y bg-gradient-hero">
          <div className="container mx-auto px-4 lg:px-6 text-center">
            <h2 className="display-2 mb-4">
              {t("automationsPage.cta.title")}
            </h2>
            <p className="text-muted-foreground mb-6 max-w-md mx-auto">
              {t("automationsPage.cta.subtitle")}
            </p>
            <Button
              variant="hero"
              size="lg"
              onClick={() => {
                // A custom build is not about the last card that was looked at.
                setSelectedAutomation("");
                setRequestOpen(true);
              }}
              className="w-full sm:w-auto min-h-[48px]"
            >
              {t("automationsPage.cta.button")}
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </section>
      </main>

      <Footer />
      <CookieConsent />
      <RequestModal
        isOpen={requestOpen}
        onClose={() => setRequestOpen(false)}
        prefilledInterest={selectedAutomation}
        title={t("request.titles.automation")}
        returnFocusTo={() => quickViewTrigger.current}
        source="automations"
      />
      <AutomationQuickView
        automation={quickViewAutomation}
        isOpen={!!quickViewAutomation}
        onClose={() => setQuickViewAutomation(null)}
        onRequestBuild={handleRequestBuild}
      />
    </>
  );
}


function AutomationCard({
  automation,
  onRequest,
  onQuickView,
}: {
  automation: Automation;
  onRequest: () => void;
  onQuickView: () => void;
}) {
  const { t } = useTranslation();

  const handleCardClick = () => {
    onQuickView();
  };

  const stop = (e: React.MouseEvent) => {
    e.stopPropagation();
  };

  return (
    <article
      className={[
        // container
        "group relative flex flex-col cursor-pointer",
        "border border-border bg-card",
        "p-5 transition-all",
        "hover:border-foreground",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        "overflow-hidden",
      ].join(" ")}
      // Mouse convenience only: the whole card opens the quick view on click. The
      // card is NOT a button (it contains buttons). Keyboard and screen-reader
      // users have the "Quick view" button inside it.
      onClick={handleCardClick}
    >

      <div className="relative space-y-4 flex-1">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="tag tag-accent">
              {automation.categoryLabel}
            </span>

            {automation.industry && (
              <span className="tag tag-muted">
                {automation.industry}
              </span>
            )}
          </div>

          <div className="tag tag-muted shrink-0">
            <Clock className="h-3 w-3" />
            <span>{automation.deliveryTime}</span>
          </div>
        </div>

        {/* Title + Outcome */}
        <div className="space-y-1">
          <h2 className="text-[17px] font-bold leading-snug text-foreground">
            <FlowText text={automation.title} />
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            <FlowText text={automation.outcome} />
          </p>
        </div>

        {/* Tools */}
        <div className="flex flex-wrap gap-1.5">
          {automation.tools.map((tool) => (
            <span
              key={tool}
              className="tag tag-muted"
            >
              {toolLabel(tool, t)}
            </span>
          ))}
        </div>

        {/* Actions row */}
        <div className="flex items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label={`${t("automationsPage.card.quickView")}: ${automation.title.replace(/\s*→\s*/g, ", ")}`}
              onClick={(e) => {
                e.stopPropagation();
                onQuickView();
              }}
              onMouseDown={stop}
              className="inline-flex items-center gap-1.5 rounded-md px-1 py-1 text-xs text-secondary
                       hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              style={{ minHeight: 32 }}
            >
              <Eye className="h-3.5 w-3.5" />
              {t("automationsPage.card.quickView")}
            </button>
          </div>
        </div>
      </div>

      {/* CTA */}
      <div className="relative mt-4 pt-4 space-y-6 ">
        {/* KPI (more “premium” block) */}
        <div className="mt-4 border-t border-border pt-3">
          <div className="flex items-start gap-2">
            <Zap className="mt-0.5 h-4 w-4 text-accent" aria-hidden="true" />
            <div className="min-w-0">
              <div className="eyebrow eyebrow-accent text-[11px]">
                {t("automationsPage.card.exampleImpact")}
              </div>
              <div className="text-sm font-semibold text-muted-foreground line-clamp-2">
                {automation.kpi}
              </div>
            </div>
          </div>
        </div>
        <div className="border-t border-border/50" />
        {/* Text link, not a filled button: one filled vermilion CTA per view, and
            the page-level CTA below already holds it. */}
        <button
          type="button"
          className="link-rule group/button inline-flex min-h-[44px] items-center text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={(e) => {
            e.stopPropagation();
            onRequest();
          }}
        >
          {t("automationsPage.card.requestBuild")}
          <ArrowRight className="w-4 h-4 ml-2 transition-transform group-hover/button:translate-x-0.5" aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}

/**
 * Skeleton loader for automation cards
 * Matches the layout of AutomationCard for smooth loading transitions
 */
function AutomationCardSkeleton() {
  return (
    <article
      className="relative flex flex-col rounded-2xl border border-border/60 bg-card p-5 overflow-hidden"
      aria-hidden="true"
    >
      <div className="space-y-4 flex-1">
        {/* Header badges */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Skeleton className="h-6 w-16" />
            <Skeleton className="h-5 w-12" />
          </div>
          <Skeleton className="h-5 w-20" />
        </div>

        {/* Title + Outcome */}
        <div className="space-y-2">
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>

        {/* Tools */}
        <div className="flex flex-wrap gap-1.5">
          <Skeleton className="h-5 w-14" />
          <Skeleton className="h-5 w-16" />
          <Skeleton className="h-5 w-12" />
        </div>

        {/* Actions row */}
        <div className="pt-1">
          <Skeleton className="h-4 w-20" />
        </div>
      </div>

      {/* CTA area */}
      <div className="mt-4 pt-4 space-y-4">
        {/* KPI block */}
        <Skeleton className="h-14 w-full rounded-xl" />
        
        <div className="border-t border-border/50" />
        
        {/* Button */}
        <Skeleton className="h-11 w-full rounded-lg" />
      </div>
    </article>
  );
}
