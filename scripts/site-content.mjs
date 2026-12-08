export const siteUrl = process.env.VITE_SITE_URL || "https://innoviaburst.com";

// Locale routing — mirror of src/lib/i18n-routing.ts (kept in sync manually
// because Node runs this .mjs directly and can't import the .ts module).
// Phase 5: `en` (default) + `fr`.
export const LOCALES = ["en", "fr"];
export const DEFAULT_LOCALE = "en";

export const localizedPath = (locale, flatPath = "/") => {
  const clean = `/${String(flatPath).replace(/^\/+/, "")}`;
  return clean === "/" ? `/${locale}/` : `/${locale}${clean}`;
};

export const offers = [
  { slug: "ai-ops-sprint", title: "AI Ops Sprint", source: "src/pages/OfferPage.tsx", changefreq: "monthly", priority: 0.75 },
  { slug: "automation-build", title: "Automation Build", source: "src/pages/OfferPage.tsx", changefreq: "monthly", priority: 0.75 },
  { slug: "mvp-launch", title: "MVP Launch", source: "src/pages/OfferPage.tsx", changefreq: "monthly", priority: 0.75 },
];

export const caseStudies = [
  { slug: "professional-services-client-onboarding", title: "Professional Services — Client Onboarding", source: "src/pages/CaseStudyPage.tsx", changefreq: "monthly", priority: 0.7 },
  { slug: "saas-support-ticket-triage", title: "B2B SaaS — Support Ticket Triage", source: "src/pages/CaseStudyPage.tsx", changefreq: "monthly", priority: 0.7 },
];

// Canonical flat (locale-less) routes that are pre-rendered for every locale.
// `/work` is intentionally absent — it 301-redirects to `/works`.
export const flatRoutes = [
  { path: "/", source: "labs/v2/index.html", changefreq: "weekly", priority: 1.0 },
  { path: "/about", source: "labs/v2/about/index.html", changefreq: "monthly", priority: 0.6 },
  // V2 pages (labs/v2, placed by scripts/integrate-v2.mjs over the React pre-render)
  { path: "/capabilities", source: "labs/v2/capabilities/index.html", changefreq: "monthly", priority: 0.9 },
  { path: "/lab", source: "labs/v2/lab/index.html", changefreq: "monthly", priority: 0.6 },
  { path: "/contact", source: "labs/v2/contact/index.html", changefreq: "yearly", priority: 0.7 },
  // Not flagged newRoute: nginx.prod.conf has always 301'd flat /work/sabboura -> /en/work/sabboura,
  // so it belongs in legacyRedirects() too (nginx, preview-server and qa:status must agree).
  { path: "/work/sabboura", source: "labs/v2/work/sabboura/index.html", changefreq: "monthly", priority: 0.7 },
  { path: "/automations", source: "src/pages/AutomationsPage.tsx", changefreq: "weekly", priority: 0.9 },
  { path: "/resources", source: "src/pages/ResourcesPage.tsx", changefreq: "weekly", priority: 0.85 },
  { path: "/industries", source: "src/pages/IndustriesPage.tsx", changefreq: "monthly", priority: 0.6 },
  { path: "/training", source: "src/pages/TrainingPage.tsx", changefreq: "monthly", priority: 0.7, newRoute: true },
  { path: "/trust", source: "src/pages/TrustPage.tsx", changefreq: "monthly", priority: 0.8 },
  { path: "/subprocessors", source: "src/pages/SubprocessorsPage.tsx", changefreq: "monthly", priority: 0.6 },
  { path: "/privacy", source: "src/pages/PrivacyPage.tsx", changefreq: "yearly", priority: 0.4 },
  { path: "/cookies", source: "src/pages/CookiesPage.tsx", changefreq: "yearly", priority: 0.4 },
  { path: "/terms", source: "src/pages/TermsPage.tsx", changefreq: "yearly", priority: 0.4 },
  // Work listing (V2, indexable, in the sitemap). Legacy flat /works 301s to /en/works.
  { path: "/works", source: "labs/v2/work/index.html", changefreq: "monthly", priority: 0.8 },
  // Emits noindex,nofollow (it's a placeholder state), so keep it OUT of the
  // sitemap to match its robots meta — same rule as the case-study routes.
  { path: "/coming-soon", source: "src/pages/ComingSoonPage.tsx", changefreq: "monthly", priority: 0.3, noindex: true },
  // Campaign landing page — pre-rendered + indexable-ready, but kept OUT of the
  // sitemap (noindex flag) until launch is confirmed. Reached via the /en/ URL.
  { path: "/lp/ai-automation", source: "src/pages/LandingPage.tsx", changefreq: "monthly", priority: 0.5, noindex: true, newRoute: true },
  // Paid-ads MVP landing page — SSG'd for both locales, noindex (out of sitemap),
  // no legacy 301 (newRoute). The robots meta is emitted by SeoHead in the page.
  { path: "/lp/mvp", source: "src/pages/LpMvpPage.tsx", changefreq: "monthly", priority: 0.5, noindex: true, newRoute: true },
  ...offers.map((o) => ({ path: `/${o.slug}`, source: o.source, changefreq: o.changefreq, priority: o.priority })),
  // Individual case-study URLs currently render the coming-soon state (real
  // CaseStudyPage is commented out in App.tsx until cases are written), so they
  // are noindex and kept OUT of the sitemap to match their robots meta. Flip
  // noindex off here and restore the App.tsx route when real content ships.
  ...caseStudies.map((c) => ({ path: `/work/${c.slug}`, source: c.source, changefreq: c.changefreq, priority: c.priority, noindex: true })),
  // (2026-12-08) The two case-study routes above are placeholders, but they are still
  // pre-rendered Vike routes with legacy 301s, so they stay in this list. They were already
  // out of the sitemap, llms.txt no longer advertises them. Remove them here only together
  // with the route in src/ and the two nginx 301 lines.
  // Pre-rendered but noindex — served as the real 404 body (nginx error_page). When
  // labs/v2/404/index.html exists, scripts/integrate-v2.mjs replaces the body with the V2 one.
  { path: "/404", source: "src/pages/NotFound.tsx", changefreq: "yearly", priority: 0.0, noindex: true, newRoute: true },
];

/** All locale-prefixed URLs to pre-render (SSG). */
export const prerenderUrls = () =>
  LOCALES.flatMap((loc) => flatRoutes.map((r) => localizedPath(loc, r.path)));

/** Sitemap entries with localized loc + metadata for every locale (excludes noindex). */
export const sitemapRoutes = () =>
  LOCALES.flatMap((loc) =>
    flatRoutes
      .filter((r) => !r.noindex)
      .map((r) => ({
        loc: localizedPath(loc, r.path),
        source: r.source,
        changefreq: r.changefreq,
        priority: r.priority,
      })),
  );

/**
 * 301 redirect map: every legacy flat URL -> its default-locale equivalent.
 * Preserves link equity during the locale migration. `/work` consolidates to
 * `/works`. The site root `/` is intentionally EXCLUDED — it is not a static
 * 301 but a per-visitor locale negotiation (see `negotiateLocale` + the
 * `location = /` block in nginx.prod.conf).
 */
export const legacyRedirects = () => {
  const map = {};
  for (const r of flatRoutes) {
    // Skip routes with no legacy flat URL (/404, /lp, /training). noindex routes
    // are LEGACY URLs and must still redirect — so gate on `newRoute`, not noindex.
    // This map is the single source for the flat 301 list: nginx.prod.conf must list
    // exactly these (scripts/check-dist.mjs compares them), preview-server.mjs uses it directly.
    if (r.newRoute) continue;
    // `/` is content-negotiated (302), not a permanent 301 to one locale.
    if (r.path === "/") continue;
    map[r.path] = localizedPath(DEFAULT_LOCALE, r.path);
  }
  map["/work"] = localizedPath(DEFAULT_LOCALE, "/works");
  return map;
};

/**
 * Pick the locale for a bare `/` request. Mirrors the nginx map in
 * nginx.prod.conf and negotiateLocale() in src/lib/i18n-routing.ts (which the
 * dev/preview middleware in vite.config.ts uses) so every server agrees:
 *   1. an explicit `locale` cookie (set by the on-site language switcher) wins;
 *   2. otherwise the browser's primary Accept-Language tag (e.g. "fr-FR" -> fr);
 *   3. otherwise DEFAULT_LOCALE.
 */
export const negotiateLocale = (acceptLanguage = "", cookieLocale = "") => {
  const cookie = String(cookieLocale).trim().toLowerCase().slice(0, 2);
  if (LOCALES.includes(cookie)) return cookie;
  const primary = String(acceptLanguage)
    .toLowerCase()
    .split(",")[0]
    .split("-")[0]
    .trim();
  return LOCALES.includes(primary) ? primary : DEFAULT_LOCALE;
};

export const buildUrl = (path = "/") =>
  `${siteUrl.replace(/\/$/, "")}${String(path).startsWith("/") ? path : `/${path}`}`;
