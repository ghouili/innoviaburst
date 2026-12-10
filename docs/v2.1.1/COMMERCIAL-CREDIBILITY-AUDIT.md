# Commercial Credibility Audit: InnoviaBurst V2.1.1

Date: 10 Dec 2026. Read-only audit. Nothing was changed on any website, repository or marketing file. No one was contacted.

Method: about 40 polite `curl` requests (status codes, `<title>`, static visible text) against innoviaburst.com, walidghouili.com, tnajem.com/.tn, facturra.com, styly.tn, sabboura.tn, freshtenancy.com, debarras-aurea.fr and the Styly App Store listing. No browser was used, so content rendered only by JavaScript (single-page apps) was **not** seen. Those cases are marked. Source: `D:\InnoviaBurst\DEV\final version\v2.1\`. Marketing inputs: `D:\InnoviaBurst\Marketing\Lean-Client-Acquisition\` (checked 9 Dec 2026 by the marketing team).

**MARKETING-OPERATIONS-HANDOVER.md: does not exist** anywhere under `D:\InnoviaBurst\Marketing` (searched recursively; the folder holds `InnoviaBurst-Growth\` and `Lean-Client-Acquisition\` only).

How the French pages are built: `labs/v2/fr/**/*.html` are generated from the English V2 pages by `labs/v2/i18n/build_fr.py` using `labs/v2/i18n/fr.json`. Change the EN HTML **and** the matching `fr.json` key, then regenerate. Do not hand-edit `labs/v2/fr/`. React pages (offer pages such as /mvp-launch) use `src/i18n/en.json` and `src/i18n/fr.json`.

---

## 1. Status table

| # | Issue | Verified? | Evidence (10 Dec 2026) | Fix location (EN / FR) | Proposed copy (EN / FR) | Owner decision? |
|---|---|---|---|---|---|---|
| a | Tnajem shown as "Live" while reported down | **Partly. The marketing finding is outdated.** tnajem.com is up but in pilot. tnajem.tn is still broken. | `https://tnajem.com` → 200, title "Tnajem — apprends avec ton prof". Page text: "Pilote · réservé aux 18 ans et +". Online payment marked "Bientôt" (coming soon). `https://tnajem.tn` → TLS fails (SEC_E_WRONG_PRINCIPAL, certificate does not match the domain). `http://tnajem.tn` → host default page (`/cgi-sys/defaultwebpage.cgi`). | Home: `labs/v2/index.html:221` (status), `:219` (desc). Works: `labs/v2/work/index.html:69-71`. FR: `labs/v2/fr/index.html:222`, `labs/v2/fr/work/index.html:72`. Key: `"Live"` in `labs/v2/i18n/fr.json:302` is shared with Facturra and Fresh Tenancy, so **add a new key**; do not change "Live". | Status EN: **"Public pilot (18+)"** / FR: **"Pilote public (18 ans et +)"**. Desc EN: "Students book live video lessons with hand-verified Tunisian tutors, from primary school to the bac." / FR: "Les élèves réservent des cours en vidéo avec des profs tunisiens vérifiés un par un, du primaire au bac." | Yes. Confirm pilot wording and age limit. Decide what tnajem.tn should do (redirect to tnajem.com, or drop it). |
| b | /en/work returns 403 | **Verified, but narrower than reported.** | `/en/work` → 301 → `/en/work/` → **403**. Same for `/fr/work/`. `/en/works/` and `/fr/works/` → 200 ("Work · InnoviaBurst" / "Réalisations · InnoviaBurst"). Every live link (home "All work", nav, footer, case-study breadcrumb) already points to `/en/works` and `/fr/works`, so the marketing claim "the All work link leads to an error" is **no longer true**. The 403 hits anyone who types /en/work, trims `/en/work/sabboura/`, or follows an old link. Cause: `dist/client/en/work/` exists only to hold `sabboura/` and has no `index.html`. | `nginx.prod.conf` next to lines 146-149 (legacy redirects). The comment at lines 116-121 requires `legacyRedirects()` in `scripts/site-content.mjs:87-108`, the preview server and `scripts/check-dist.mjs` to stay in sync. | Add `location ~ ^/(en\|fr)/work/?$ { return 301 /$1/works; }`, or pre-render a redirect page at `/{en,fr}/work/index.html`. No copy change. | No (dev task). |
| b2 | *Related, new:* unknown URLs return 200 (soft 404) | Verified on live. | `/en/zz-nonexistent` and `/en/partners` → **200**, 2,926-byte root "Redirecting…" shell that meta-refreshes to `/en/`. The repo's `nginx.prod.conf:369` says `try_files $uri $uri/index.html =404` (a real 404), so the **live server config may differ from the repo** (not checked on the server). | Live nginx vs `nginx.prod.conf`. | n/a | No. Dev to diff the live config. |
| c | Facturra: obsolete deadline information and stack claims | **Verified.** | facturra.com (static HTML) still shows "Compte à rebours du mandat Sept 2026…" and "Septembre 2026 arrive vite", 3 months after that date. The front end is a **Vite build** (`/assets/index-DMszZGy7.js`, no `_next/` markers). innoviaburst.com tags it **Next.js**, and walidghouili.com/work/facturra says "Next.js application… Stack MERN · Next.js". The innoviaburst copy "built for France's 2026 mandate" reads as forward-looking, but the 2026 step has already started. innoviaburst.com makes **no** integration claims for Facturra (no Iopole, Docaposte, API or PDP). Those claims appear only on facturra.com (see §3). | Home desc `labs/v2/index.html:183`, tags `:184`. Works desc `labs/v2/work/index.html:37`, tags `:38`. FR via key `labs/v2/i18n/fr.json:301` (output at `labs/v2/fr/index.html:184-185`, `labs/v2/fr/work/index.html:38-39`). | EN: "Factur-X e-invoicing for freelancers and small firms, built for France's e-invoicing reform." / FR: "La facturation électronique Factur-X pour les indépendants et les petites entreprises, conçue pour la réforme française de la facturation électronique." Tags: replace `Next.js` with the confirmed framework, for example `React · Vite` **[confirm]**. Keep `Factur-X`. Drop `MongoDB`/`OVHcloud` unless confirmed. | Yes. Exact Facturra stack (front and back). Whether to show dates at all (avoid them unless checked against the DGFiP calendar). |
| d | Styly release information | **Verified. innoviaburst.com is correct; walidghouili.com is outdated.** | App Store (TN storefront) listing `id6760997988` → 200, "Styly App", Social Networking. The listing is published by an **individual developer account** (copyright line "© 2026 Stylista Network"). The release date (6 Oct 2026) could not be re-read from static HTML. walidghouili.com home: "App Store submission in progress". /work/styly: "Outcome → Live on Google Play; App Store release in progress". innoviaburst.com: "Live on the App Store and Google Play" (correct). styly.tn title/description: "Your Personal Style Assistant… AI-powered fashion recommendations", which does not match the marketplace described elsewhere. | innoviaburst status is correct (`labs/v2/index.html:228`, `labs/v2/work/index.html:77`, FR key `fr.json:481`). Open point: the **"Own product"** label at `labs/v2/index.html:224` and `labs/v2/work/index.html:74` conflicts with the store ownership and with walidghouili.com ("brand owner controls the stores"). | If Styly is a client product: label EN "Client project" / FR "Projet client" (existing class `kind`, no `own`). Desc EN: "A social marketplace app where brands reach their clients. We build the app and run its releases." / FR: "Une application de marketplace sociale où les marques touchent leurs clients. Nous développons l'application et gérons ses mises en ligne." | **Yes.** Own product or client project? Written permission to show it if it is a client project. |
| e | Inconsistent project counts | **Verified across sites. Consistent inside innoviaburst.com.** | innoviaburst.com: home "Delivered 10+ projects", About "10+ projects", Works "10 projects / Ten projects" (exactly 10 are listed). walidghouili.com: "20+ products shipped" (twice on the home page). | `labs/v2/index.html:69`, `labs/v2/about/index.html:35`, `labs/v2/work/index.html:6,32,33`. FR keys `labs/v2/i18n/fr.json:474` ("10+ projects"), `:288-289`, `:468`. Output `labs/v2/fr/index.html:70`, `labs/v2/fr/about/index.html:36`. Unused key `fr.json:437` "10+ products". | Option A (recommended, verifiable): EN "**10 projects**, listed on our Work page" / FR "**10 projets**, détaillés dans nos réalisations". Home stat: `<dd>10 projects</dd>` / `<dd>10 projets</dd>`. On walidghouili.com, make the scope explicit, see §3. | Yes. One verified number, and what it counts (company projects vs Walid's whole career). |
| f | Inconsistent MVP timelines | **Verified across sites. Consistent inside innoviaburst.com.** | innoviaburst.com uses 6–10 weeks everywhere: home, About, Capabilities, /mvp-launch (title "MVP development: a live MVP in 6 to 10 weeks"). Example builds show 6-8, 8 and 8-10 weeks, all inside the range. walidghouili.com: title "MVP Development in About 4 Weeks", "Idea to shippable MVP in ~4 weeks", "4 wks". Marketing doc 04 proposes "1 to 3 four-week sprints, typically 6–10 weeks". | No change needed on innoviaburst.com if 6–10 weeks stays the company promise. Occurrences: `labs/v2/index.html:142`, `labs/v2/about/index.html:37`, `labs/v2/capabilities/index.html:115`, `src/i18n/en.json:483,1627,1636,1643,1652,1798,1833,1885,1901-1902,2177-2178,2182,2294,2298,2314,2373,2413,2433`. FR: `src/i18n/fr.json` same lines plus `:1746`, `labs/v2/i18n/fr.json:141,514`. | Optional clarifier on /mvp-launch (`src/i18n/en.json:2298` / `fr.json:2298`) EN: "We build in fixed-scope sprints: a focused first release can ship in about four weeks, and most MVP Launch builds are live in 6 to 10 weeks." / FR: "Nous travaillons en sprints au périmètre fixe : une première version ciblée peut sortir en environ quatre semaines, et la plupart des projets MVP Launch sont en service en 6 à 10 semaines." | Yes. Which promise is canonical (4 weeks vs 6–10 weeks). |
| g | Missing white-label / agency partnership information | **Verified.** | No agency or white-label offer anywhere on innoviaburst.com (static text of home, About, Works, Contact, /mvp-launch). The only match is the "White-label LMS" project. `/en/partners` and `/en/audit` are soft 404s (see b2). Ready-made copy exists: `Marketing\…\dept\content\page-partners.md` (EN/FR, SEO title and meta, form spec). It contains unapproved **[confirm]** commitments: a 48 h written estimate and a 30-day bug-fix warranty. Owner facts: "serving businesses **and agencies** internationally". | New page `/en/partners` + `/fr/partenaires` (V2 page under `labs/v2/partners/`, or React offer page). Add it to `flatRoutes` (`scripts/site-content.mjs`), the sitemap, nav (`labs/v2/partials/header.html:8-18`, FR via `fr.json`) and footer. Short mention on home services block near `labs/v2/index.html:142` and on Capabilities. | Home or Capabilities line EN: "**For agencies:** we build under your brand, in your repo, with an NDA. Send one ticket to start." / FR: "**Pour les agences :** nous développons sous votre marque, dans votre dépôt, avec un NDA. Commencez par un premier ticket." Full page: use `page-partners.md` minus unapproved [confirm] lines. | **Yes.** Approve the page copy, the 48 h estimate, the 30-day warranty, the non-solicitation clause and the pilot-ticket offer. No prices. |
| h | Missing meeting booking options | **Verified.** | innoviaburst.com has no scheduler link (no calendly, cal.com or similar on any fetched page). V2 Contact = a 4-step EmailJS form plus "Prefer email?" mailto. React offer pages have a "Request a 15-min call" modal that only collects details ("we will propose two time slots within 48 hours", `src/i18n/en.json:246-249`). walidghouili.com links `https://calendly.com/walid-ghouili` (verified in its HTML). Marketing uses a **30-min** call everywhere (06, 09, page-partners.md, page-audit.md), which conflicts with the site's "15-min call" (`src/i18n/en.json:50,274`). | Contact: `labs/v2/contact/index.html:71` (next to "Prefer email?"), FR key `labs/v2/i18n/fr.json:260`. React: `src/i18n/en.json:50,246-249,274,351,817` and `src/components/BookingModal.tsx` (add a direct link). CSP: a plain link needs no change. An **embedded** widget needs `frame-src`/`script-src` additions in `nginx.prod.conf:353`. | EN button: "**Book a 30-min call** ↗" (with `data-umami-event="calendly-click"`) / FR: "**Réserver un appel de 30 min** ↗". Helper EN: "Prefer to pick a time? Book directly in our calendar." / FR: "Vous préférez choisir un créneau ? Réservez directement dans notre agenda." | **Yes.** Use Walid's personal Calendly on the company site or a company event type? 15 or 30 minutes? |

### Additional credibility findings (not in the original list)

| # | Issue | Verified? | Evidence | Fix location | Proposed copy | Owner decision? |
|---|---|---|---|---|---|---|
| i | Fresh Tenancy link shows unrelated content | Verified on static HTML only (JS may render more) | `https://freshtenancy.com` → 200, `<title>Fuera del Manual</title>` (Spanish). No property or tenancy wording in the static HTML. innoviaburst.com lists it as "Own product · PropTech, UK · Live". | `labs/v2/work/index.html:79-83`. FR `labs/v2/fr/work/index.html:80-84`. | Until confirmed, remove the "Visit freshtenancy.com" link and set status EN "Live (private)" / FR "En service (accès privé)", or remove the entry and change the count to 9. | **Yes.** What is at freshtenancy.com today? |
| j | Sabboura scope outdated | Verified | sabboura.tn: `lang="fr"`, FR · AR · EN, covers Maths · Physique · Histoire · Géographie for 3rd and 4th year (bac). innoviaburst.com says "bac maths and physics" and "Arabic first". | `labs/v2/index.html:199`, `labs/v2/work/index.html:50`, `labs/v2/work/sabboura/index.html:6,17,39`. FR keys `labs/v2/i18n/fr.json:308,337,357`. | EN: "A voice-first AI tutor for bac students that explains, draws and animates as it teaches: maths, physics, history and geography." / FR: "Un tuteur IA vocal pour les élèves du bac, qui explique, dessine et anime pendant qu'il enseigne : maths, physique, histoire et géographie." Languages EN "French, Arabic and English" / FR "Français, arabe et anglais". | Light. Confirm the subject list. |
| k | Founder title differs from owner's facts | Verified in source | Site: "Walid Ghouili, Founder & CTO" (`labs/v2/about/index.html:61`), "Founder and CTO" (`fr.json:224,405,494`), `src/i18n/en.json:2858` / `fr.json:2858` "Founder & CTO, InnoviaBurst". Owner: "Founder & Managing Director". Marketing docs also say "CTO". | Lines listed. | EN "Walid Ghouili, Founder & Managing Director" / FR "Walid Ghouili, fondateur et gérant" (for an SUARL the legal role is *gérant*; "directeur général" is an alternative) **[confirm FR term]**. Keep the Fractional CTO / Technical Consultant positioning on walidghouili.com. | **Yes.** FR title and whether "CTO" stays anywhere on the company site. |
| l | Sitemap URLs cause a redirect on every entry | Verified | All `<loc>` entries lack a trailing slash, for example `/en/about` → 301 → `/en/about/`. | Sitemap generator (`scripts/site-content.mjs` / sitemap build). | n/a | No (SEO hygiene; see TECHNICAL-SEO-AUDIT.md). |

---

## 2. What the website must support (from the marketing documents)

### 2.1 The seven commercial offers (`04-COMMERCIAL-OFFERS.md`, status: internal draft, **not approved**)

| # | Offer | Scope summary | Internal price band (**DO NOT PUBLISH**) | On innoviaburst.com today? |
|---|---|---|---|---|
| 1 | Technical Architecture & Software Audit (+ 3-day MVP Scoping) | 2 weeks, one product, read-only access, risk register, 90-day plan, debrief. No fixes, no pen-test certification, no legal opinion | Scoping 600–1,200 EUR. Audit 1,800–3,500 EUR | **No** (only on walidghouili.com/services/technical-audit). Copy ready: `dept/content/page-audit.md` |
| 2 | MVP Development (MVP Sprint / MVP Launch) | Fixed-scope 4-week sprints, 1–3 sprints, Next.js and/or Flutter, CI/CD, EU hosting, 30-day warranty | 6,000–15,000 EUR per sprint | Yes, as **MVP Launch (6–10 weeks)** |
| 3 | Website & Application Modernization | Audit-lite, migration plan, rebuild, SEO-safe migration | 3,000–12,000 EUR per phase (Tunisia: existing TND grids) | Partly (C.02 Web platforms). No dedicated page |
| 4 | AI Workflow Automation (AI Ops Sprint / Automation Build) | One workflow in 10 business days, n8n or code, human approval, before/after measurement | AI Ops Sprint 2,000–4,500 EUR | Yes (AI Ops Sprint 10 days, Automation Build 4–6 weeks) |
| 5 | API & Business System Integration (Integration Sprint) | Connectors, retries, logging, tests, runbook | 2,500–8,000 EUR | Partly (C.04 Integration & automation) |
| 6 | White-label Engineering Partnership (agencies) | NDA, non-solicitation, 48 h estimate, work in the agency's repo, paid pilot ticket, monthly capacity block | 250–400 EUR/day partner rate | **No.** Copy ready: `dept/content/page-partners.md` |
| 7 | Fractional CTO | 1–2 days/week, 3-month minimum | 2,500–4,500 EUR/month (1 d/wk). 4,500–8,000 EUR/month (2 d/wk) | **No** (walidghouili.com only) |

Pricing rule from 04: "Prices stay off public pages. Sites say 'fixed quote after a scoping call'". The site already follows this (`src/i18n/en.json:2179,2415`). **No price band may be published unless Walid approves it in writing.** The "Training" offer on the site (S.04) is not among the seven, so marketing needs to decide where it belongs.

Naming conflicts: marketing uses "MVP Sprint", "Integration Sprint" and "Modernization Sprint". The site uses "MVP Launch" and capability names C.01–C.04. Doc 04 itself says to keep the public names, so align the marketing material to the site, not the reverse.

### 2.2 Case studies: real vs demonstration

| Item | Type | Status |
|---|---|---|
| Facturra, Tnajem, Styly, Sabboura, Débarras Aurea (`dept/content/case-study-*.md`) | **Real projects**, drafts EN/FR, unpublished | Depend on about 40 facts in `facts-to-confirm.md` (role, dates, stack, ownership, client permission for Débarras Aurea, Styly ownership). Tnajem draft says "unreachable", which is now outdated: it is a live pilot |
| Sabboura case study on site (`/en/work/sabboura`) | Real, live | Outdated scope (row j) |
| /mvp-launch "Example builds" (`src/i18n/en.json:2438-2456`) | **Demonstration**, labelled "They are not client projects." | OK as labelled |
| Product mock-ups on home and Works | **Illustration**, labelled "Design illustration, not a screenshot." | OK |
| Two retired placeholder case studies (`professional-services-client-onboarding`, `saas-support-ticket-triage`) | Former demos, now 301 to /works | OK |
| Internal ERP, White-label LMS (Works 09–10) | Real, "Under NDA" | Owner to confirm that both exist as described |

Proof gaps listed by marketing: no testimonials, no sample audit report, no measured metrics. None may be invented.

### 2.3 Positioning statements

- Marketing (01): "A senior-led engineering studio in Tunis. A CTO leads every project, the client owns the code, and we work in French on European hours." Not cheap outsourcing, the message is reduced risk.
- Owner facts (current brief): "senior-led creative engineering and software studio based in Tunisia, serving businesses and agencies internationally". Walid = Founder & Managing Director. Personal positioning: Fractional CTO / Technical Consultant.
- Live site: "AI, product and engineering studio in Tunis… for teams in Europe and Africa", "A founder-led studio. Walid Ghouili leads every project".
- **Conflicts:** "AI, product and engineering" vs "creative engineering and software". "Europe and Africa" vs "internationally, including agencies". "Founder & CTO" vs "Founder & Managing Director". Owner to approve one canonical line for title tags, About and footer.

### 2.4 Booking tool

Calendly free, `calendly.com/walid-ghouili`, 30-min call, intended as a secondary CTA next to every form (09 W6, page-partners.md, page-audit.md). Tracking event `calendly-click` with `location` and `page` properties.

### 2.5 CRM and pipeline

- Tool: `dept/ops/InnoviaBurst-CRM.xlsx` (sheets Leads, Pipeline, Weekly, Suppression). Future options: Twenty (self-hosted) or HubSpot free, only past about 150 active leads or 2+ sellers. Optional n8n flow form → CRM row (needs approval).
- Status dropdown: Researched → Approved → Contacted → Conversation → Discovery done → Proposal sent → Won → Lost / Nurture. Invoiced and Cash collected are tracked as separate values.
- Channels: LinkedIn, Email, Contact form, Phone, WhatsApp Business, In person, Warm intro, Referral. Reply type: Positive / Neutral / Negative / Opt-out. Currency: EUR, TND (never converted).
- CRM v2: 103 leads (Tier A 15, B 41, C 47).

### 2.6 Content calendar themes (`07-CONTENT-CALENDAR.csv`, 32 entries, 15 Dec 2026 – 12 Jan 2027)

Pillars: Founder/MVP, Agency partnership, AI & automation, Behind the scenes, Services, Proof (case-study posts), Engineering lesson, Recap. Channels: Walid's LinkedIn (main), InnoviaBurst LinkedIn page, Facebook, Instagram. CTAs point to the due-diligence checklist (walidghouili.com/checklist), case studies and /partners. Several of these **do not exist** on innoviaburst.com yet (case studies, /partners).

### 2.7 Conflicts between marketing docs and the live site (summary)

1. Marketing says the home "All work" link gives a 403. It no longer does (row b).
2. Marketing says Tnajem is unreachable. It is now a live pilot (row a).
3. The tracking-spec example UTM link `innoviaburst.com/en/partners?...` points to a page that does not exist (it returns a soft 404 to the home page).
4. 30-min call (marketing) vs 15-min call (site).
5. Marketing routes form email to `walid.ghouili@innoviaburst.com`. The public contact is `contact@innoviaburst.com` (site form via EmailJS). The owner should confirm the inbox.
6. Marketing calls Walid "CTO". The owner says "Founder & Managing Director".
7. Marketing wants a self-hosted Umami. The site already ships consent-gated Meta Pixel code (`src/lib/meta-pixel.ts`, `src/lib/lp-tracking.ts`, CSP allows connect.facebook.net) and GA4 no-op hooks. Spec authors should reconcile these.

---

## 3. Recommendations for other sites (not innoviaburst.com, recommendations only)

**walidghouili.com**
- Styly: change "App Store submission in progress" / "App Store release in progress" to "Live on Google Play and the App Store". Align the ownership wording with the decision in row d.
- Project count: "20+ products shipped" → either the same verified number as innoviaburst.com, or scope it explicitly, for example "20+ products shipped across my career, 10 of them with InnoviaBurst" **[confirm numbers]**.
- MVP: "about 4 weeks" → "a focused first release in about 4 weeks; most MVPs live in 6–10 weeks with InnoviaBurst" (or whichever promise the owner picks in row f).
- Facturra case study: "Next.js application… Stack MERN · Next.js" → the confirmed stack (the live front end is Vite).
- Sabboura: "bac maths and physics… Arabic-first UI" → current scope (maths, physics, history, geography; French default with Arabic and English).
- Tnajem: "Live at tnajem…" → "Public pilot (18+)".

**facturra.com**
- Remove or replace the "Compte à rebours du mandat Sept 2026" and "Septembre 2026 arrive vite" blocks. Suggested FR: "La réception des factures électroniques est obligatoire depuis septembre 2026. L'émission devient obligatoire pour les TPE et PME en septembre 2027 **[vérifier le calendrier DGFiP]**."
- Unverifiable claims to confirm or remove: "validé par la DGFiP, accepté par toutes les PDP du marché", "Compatible avec toutes les Plateformes Agréées", "Conforme PPF" (the PPF's role was narrowed in the reform, so check the wording), pilot figures (25 companies, 1,800 invoices, 4 min 32 s, 99.9 %), the competitor comparison table, "API & webhooks" and "SSO" on the Enterprise plan, imports from Sage/EBP/Pennylane/QuickBooks, "Connectée à Iopole, bientôt à Docaposte".
- Legal identity: the footer states "© 2026 Facturra SAS · RCS Paris 932 451 089 · TVA FR 12 932 451 089 · Made in Paris" and "L'équipe Facturra est basée à Paris". innoviaburst.com calls Facturra an InnoviaBurst own product (InnoviaBurst SUARL, Tunisia). **Either a French SAS exists, or these lines are a serious legal risk.** Owner and lawyer to confirm. Not verified.
- "Statut Beta privée" alongside public pricing and sign-up: pick one status.
- The "Mentions légales" page reported as "Bientôt disponible" could not be re-checked (single-page app, no browser used). Re-check manually.

**tnajem.tn**: the certificate does not cover the domain and HTTP shows the host default page. Redirect to tnajem.com or park it properly.

**styly.tn**: the title and description ("AI-powered fashion recommendations") do not match the marketplace described in the stores and on our sites.

**freshtenancy.com**: serves "Fuera del Manual". Confirm what this domain is before linking to it.

**debarras-aurea.fr** (client site): up (200). Marketing flags a `generator: v0.app` meta tag and unverified ratings and reviews. Client decision.

---

## 4. Inputs for analytics, attribution and CRM specs

What the marketing department has already defined. Specs should reuse these and not reinvent them.

**Budget and targets**
- Budget: **0 TND**. No paid tools, ads or subscriptions. Self-hosted or free only (`10-TOOLS-AND-BUDGET.md`).
- Commercial target: **10,000 TND attributable contracted revenue**, tracked separately from cash collected (01, report §2). Baseline 9 Dec 2026: 0 sent, 0 contracted, 0 collected.
- Currency rule: EUR and TND always kept separate, never converted silently.

**Analytics tool** (`dept/ops/tracking-spec.md`, recommendation, not approved)
- Umami, self-hosted on the OVH VPS via Docker + nginx at `stats.innoviaburst.com` (suggested). One instance with two websites (innoviaburst.com, walidghouili.com). Port 3000 may clash with n8n. Tracker script renamed `ib.js`, `data-do-not-track="true"`. **Do not** set `data-exclude-search` (it would drop UTMs).
- Site impact: CSP (`nginx.prod.conf:353`) must add the Umami origin to `script-src` and `connect-src`. Privacy and sub-processors pages need an update. Reconcile with the existing consent-gated Meta Pixel and GA4 hooks.
- Also listed: Google Search Console, Bing Webmaster Tools, LinkedIn native analytics.

**Events** (kebab-case, 50 characters max, no personal data in properties)
1. `contact-submit` (on success only): `form`, `lang`, `heard`
2. `calendly-click`: `location` (hero/nav/footer/pricing/faq/partners), `page`
3. `checklist-download`: `asset`, `location`
4. `partner-ticket-submit` (on success): `lang`, `type` (staffing / fixed-scope / audit)
5. `case-study-view`: `case`, `lang` (optional `case-study-open` on card click)
6. `language-switch`: `from`, `to`

**UTM convention**
- `utm_source`: linkedin, facebook, instagram, email, referral
- `utm_medium`: post, dm, profile, signature
- `utm_campaign`: `<segment>-<mon><yy>`, for example `agencies-jan27`, `founders-jan27`, `tunisia-jan27`
- `utm_content` (optional): experiment ID `ag-1`, `ag-2`, `fd-1`, `fd-2`, `tn-1`, or `post-<yyyymmdd>`
- Rules: lowercase, hyphens, no prospect names, one link per message variant, never per person.
- Site status: first-touch UTM capture **already exists** (`src/lib/attribution.ts`, `labs/v2/src/attribution.js`, session key `ib-attr`: utm_source/medium/campaign/content + referrer host + landing_page, sent with enquiries via `src/lib/submit-lead.ts:230-233`). This matches the spec.

**"How did you hear about us?" field** (required, contact form and partner ticket form, EN/FR)
- Codes: `linkedin-post`, `linkedin-message`, `email`, `google`, `facebook-instagram`, `referral`, `event`, `directory`, `other` (+ optional `heard_about_other`, 100 characters max). Labels in EN/FR are in tracking-spec §4.
- **Not present** on the live form (`labs/v2/contact/index.html`, 4 steps: goal, idea, timing, contact).

**Pipeline stages** (09 §4, CRM workbook): Lead/Researched → Approved → Contacted → Conversation → Discovery done (qualification 0–6, qualified = 4+) → Proposal sent → Won (contracted) → Invoiced → Cash collected. Lost has a reason; Nurture has a re-contact date. Opt-outs go to the Suppression sheet.

**KPIs** (11, 12)
- Leading, weekly: messages sent by segment and channel, invitation acceptance %, reply %, positive reply %, posts, comments from target profiles, calls booked, LinkedIn profile and page visits.
- Lagging, monthly: discovery calls, qualified opportunities, proposals (count and value), won/contracted, invoiced, cash collected (EUR and TND).
- Website (once tracking is live): visits from LinkedIn, contact-form submits, Calendly clicks, checklist downloads.
- Benchmarks to test (assumptions): positive reply rate 8–15 %, 1 discovery call per 10–15 Tier A messages. Decision rule: rewrite if under 5 %. No paid ads until a repeatable message → call → proposal path exists.
- Reporting: Friday review (`dept/ops/friday-review.md`) into `12-MARKETING-DASHBOARD.md`. Never estimate: unknown = "n/a".

**Tools already in place**: Zoho Mail, Calendly free, LinkedIn free plus company page, Meta Business Suite, n8n on the VPS, the RevenueOS project (built, not deployed), the CRM workbook.

---

## 5. Decisions needed from the owner (consolidated)

1. Tnajem public status wording (pilot, 18+) and what tnajem.tn should do.
2. Facturra: exact stack. Legal entity and address shown on facturra.com. Which facturra.com claims stay.
3. Styly: own product or client project (and permission).
4. One verified project count, and what walidghouili.com's "20+" counts.
5. Canonical MVP promise (about 4 weeks vs 6–10 weeks).
6. Approve the /partners page and its commitments (48 h estimate, 30-day warranty, pilot ticket). Approve /audit.
7. Booking: which Calendly link, 15 or 30 minutes.
8. Founder title (Founder & Managing Director; FR "gérant"?) and one canonical positioning line.
9. Fresh Tenancy: keep, unlink or remove.
10. Umami deployment, "How did you hear about us?" field, privacy-page update, and the destination inbox for leads.
