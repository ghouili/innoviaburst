# V2 in production · integration guide

Branch: `v2/integration`. Last updated 2026-12-08. Nothing is deployed by this branch on its own.

## How the site is put together
One site, two build families, one design system.

- **React pages** are pre-rendered by Vike (`npm run build`).
- **V2 pages** are static HTML built by Vite in `labs/v2`, then placed into `dist/client` by `scripts/integrate-v2.mjs` during `postbuild`.
- **Both families now use the V2 design system**: same tokens (graphite `#101114`, ivory `#F3F1EB`, vermilion `#FF5C35`), same fonts (Space Grotesk, Inter, IBM Plex Mono, self-hosted in `public/fonts`), same burst mark, same header and footer model, same `ib-theme` light/dark choice. A visitor should not be able to tell which family rendered a page.

| URL (same under `/fr/`) | Served by |
|---|---|
| `/en/` (home) | V2 |
| `/en/works`, `/en/work/sabboura` | V2 |
| `/en/capabilities`, `/en/lab`, `/en/contact`, `/en/about` | V2 |
| `/en/404` and every unknown URL | V2 when `labs/v2/404/index.html` exists, otherwise React |
| Offers (`/ai-ops-sprint`, `/automation-build`, `/mvp-launch`), automations, training, resources, industries, trust, subprocessors, legal, landing pages | React |

`/` negotiates the language (cookie `locale`, then Accept-Language, then English) with a 302. The language switch on both families sets that cookie.

### Navigation model
One header on every page: **Work, Capabilities, Services, Lab, About, Contact**, plus the "Start a project" button, the language switch and the theme switch.

- Services opens a list: AI Ops Sprint, Automation Build, MVP Launch, Automations, Training. Those five are React pages.
- Work, Capabilities, Lab, About and Contact are V2 pages.
- The header source for V2 is `labs/v2/partials/header.html`. The React header mirrors it. Change both together.

### Home: sections with a soft snap
The home story is a sequence of chapters driven by scroll.

- Each chapter holds until the next one arrives, then settles once. When scrolling stops near the start of a chapter the page eases onto it (soft snap).
- **Content bands** (offers, work and the other blocks inside the chapters, styled in `labs/v2/src/home-bands.css`) scroll freely. The snap never traps a reader inside a band.
- The snap is off for keyboard scrolling (arrows, Page keys, Space, Home, End, Tab), while a finger is on the screen, and with `prefers-reduced-motion`.

### Moving between the two families, and the Back button
- A React link to a V2 route is a **full document load**. `V2Gate` and `src/lib/v2-routes.ts` turn client-side navigation to a V2 URL into a real page load. It never fires on the first load, so there is no loop when V2 is switched off.
- V2 pages **reload on `popstate`** when the address no longer matches the page that is on screen (`labs/v2/src/chrome.js`). This is the Back-button fix: going Back from a V2 page to a React page (or the other way) used to change the address and leave the old page on screen.
- If a new V2 route is added, add it to `src/lib/v2-routes.ts` as well, or React will try to render it client-side.

## Build
Requirements on the build machine: **Node 20.19+ (or 22.12+)**, npm, and **python3**.

- Node: `labs/v2` builds with Vite 8.
- python3: `labs/v2/i18n/build_fr.py` generates the French pages. Without it the V2 build stops.

`npm run build` does this, in order:

1. `prebuild`: env secret check, sitemap.
2. Vike pre-render of the React pages into `dist/client`.
3. `postbuild`, first step `scripts/integrate-v2.mjs`:
   - installs `labs/v2` dependencies if they are missing (`npm ci` when `labs/v2/package-lock.json` exists)
   - builds `labs/v2` in integrated mode (`IB_INTEGRATED=1`: assets under `/assets/v2`, indexable, production EmailJS keys, prototype labels removed)
   - prepares the 14 V2 pages (7 per language), rewrites every link, canonical and hreflang to production URLs with no trailing slash
   - places the V2 404 at `/en/404/`, `/fr/404/` and `/404.html` when `labs/v2/404/index.html` exists, always `noindex` and with no canonical
   - **refuses to write anything** if a page still contains the word "prototype" or has a title with "coming soon" or "bientôt". One exception is coded in the script: a heading that is exactly "Prototype" (the process step on the home and about pages).
   - copies the V2 assets (never V2's own `robots.txt` or `sitemap.xml`)
4. `verify-static-assets`, then `strip-modulepreload`.

What the integration keeps from production:
- **Search titles and descriptions** of the home and about pages.
- **Structured data (JSON-LD)**: home, about and works carry their React JSON-LD. New pages get Organization and WebSite plus a BreadcrumbList.
- **`robots.txt` and the sitemap** stay production's own (`scripts/site-content.mjs` is the route list).

### How the French pages are generated
- English is the only hand-written source: `labs/v2/**/index.html` and `labs/v2/partials/*.html`.
- `labs/v2/i18n/build_fr.py` runs at the start of every V2 build. It translates text nodes and user-facing attributes with `labs/v2/i18n/fr.json`, writes `labs/v2/fr/**/index.html` and the `*.fr.html` partials, and points internal links at `/fr/`.
- The script **fails the build** and lists the strings when a visible string has no entry in `fr.json`. Nothing ships half in English.
- Never edit the files under `labs/v2/fr/` or the `*.fr.html` partials by hand. Edit the English source and `fr.json`.
- `head.html` is shared by both languages (there is no `head.fr.html`).
- The React pages use `src/i18n/en.json` and `fr.json` as before.

## Checks on the built site
`scripts/check-dist.mjs` is the last gate. It is read-only, needs no network, and exits 1 on any of these:

1. Placeholder wording in any shipped text file: "V2 prototype", "Prototype V2", "being wired up", "PROOF PLACEHOLDER", "Your logo".
2. An HTML document with no `<title>` or an empty one.
3. An internal `href`, `src`, `srcset` or `poster` that leads nowhere. A URL counts as fine when nginx would answer it: an exact file, a folder with `index.html`, a flat URL from the 301 list, or `/`.
4. A flat 301 list in `nginx.prod.conf` that differs from `legacyRedirects()` in `scripts/site-content.mjs`.

```
node scripts/check-dist.mjs                  # checks dist/client
node scripts/check-dist.mjs path/to/webroot  # checks another folder
CHECK_DIST_VERBOSE=1 node scripts/check-dist.mjs
```

Suggested `package.json` script: `"check:dist": "node scripts/check-dist.mjs"`.

Other checks that already existed: `npm run verify:seo` (38 indexable routes against `scripts/seo-baseline.json`), `verify:jsonld`, `qa:titles`, `qa:status` (redirects and 404s against `scripts/preview-server.mjs`), `qa:axe`.

## Deploy (`deploy.sh`)
The script used to delete the live `dist/` and then build, so the site was down during every build and stayed down after a failed one. It now works like this:

1. **Preflight.** Stops with a clear message if node is older than 20.19, or if npm, git, tar or python3 is missing. Nothing has been touched at that point.
2. **Update the source** (`git fetch`, `git reset --hard origin/$BRANCH`). `dist/` is git-ignored, so the live site is not affected.
3. **Stage.** The source is copied to `$APP_DIR/.deploy-stage`.
4. **Install and build in the staging folder.** `npm install --legacy-peer-deps` for the app as before, `npm ci` for `labs/v2`, then `npm run build`.
5. **Check.** `scripts/check-dist.mjs` runs on the staged build.
6. **Swap.** Only when 4 and 5 passed: `dist` becomes `dist.prev` and the staged build becomes `dist`. Two renames, no copy.
7. PM2 is reloaded as before. nginx needs no reload for a normal deploy.

If anything fails before step 6 the running site is untouched, and the failed build stays in `.deploy-stage` for inspection.

### Rollback
| Situation | What to run | What it does |
|---|---|---|
| The new build is wrong, go back now | `IB_ROLLBACK_PREV=1 bash deploy.sh` | Swaps `dist` and `dist.prev`. No build, no network, a few seconds. Run it again to swap back. |
| The V2 pages are the problem | `IB_SKIP_V2=1 bash deploy.sh` | Full build without the V2 integration. The React pages return at the same URLs. python3 is not needed for this build. |
| Go back further | deploy the previous commit | Normal deploy of older source. |

### nginx (`nginx.prod.conf`)
Reload nginx (`nginx -t` first) whenever this file changes. Current state:

- Root `/var/www/innoviaburst/dist/client`. Real 404s, no SPA fallback.
- Flat URLs 301 to `/en/...`. The list is identical to `legacyRedirects()` and `check-dist` enforces that. `/about` was missing and has been added.
- 404 page by language: French body for anything under `/fr/`, English otherwise.
- Cache: `/assets/` and `/fonts/` one year, immutable (images under `/assets/` included). `/models/` 7 days. Other images and favicons 1 week. HTML never cached.
- **Content-Security-Policy is enforced** (it was Report-Only). Same directives. A commented Report-Only line is kept for testing policy changes. `'unsafe-inline'` for scripts is still there for the theme pre-paint snippets and can be replaced by hashes later.
- **HSTS is still off.** The owner must confirm HTTPS on every subdomain before it is enabled.
- A font file in `/fonts/` is cached for a year under its name. Ship a changed font under a new file name.

## Brand assets
Generated from the burst mark on graphite: `public/favicon.ico` (16, 32, 48), `favicon-16x16.png`, `favicon-32x32.png`, `apple-touch-icon.png`, `android-chrome-192x192.png`, `android-chrome-512x512.png`, `logo.png` (512, the Organization logo in JSON-LD), `og.jpg` (1200×630, default share card for the React pages). `public/site.webmanifest` names the app innoviaBURST with the graphite theme colour.

The V2 pages use their own share cards, `labs/v2/public/og/innoviaburst-en.jpg` and `-fr.jpg`, and link the same favicons and manifest from `labs/v2/partials/head.html`. `labs/v2/public` holds no icon copies, so there is one set to maintain.

## Before the first deploy of this branch
1. Node 20.19+ and python3 on the server (the script checks both).
2. npm registry access from the server for the two installs.
3. EmailJS: the production domain must be in the allowed origins. The V2 contact form uses the same keys as the React forms.
4. Reload nginx with the new config. The CSP is enforced from this point: open a few pages with the browser console open.
5. Look at a few pages on real phones, especially the home 3D and the section snap.

## Still needs input from the owner
- **Real screenshots** of the products for the work pages. Product visuals that are still mock-ups should be replaced.
- **Scheduling URL** for "book a call" (Cal.com, Calendly or other). The booking step has no provider URL yet.
- **Trust Pack and DPA documents.** `/trust-pack.pdf` is linked from the trust and landing pages and does not exist, so `check-dist` reports it and blocks the deploy until the file is added or the links are removed.
- **Analytics choice.** No analytics vendor loads by default. The consent-gated hooks exist, the tool has to be chosen.
- **HSTS**: confirmation that every subdomain serves HTTPS.
- The two placeholder case-study routes (`/work/professional-services-client-onboarding`, `/work/saas-support-ticket-triage`) are still pre-rendered, noindex and out of the sitemap. Removing them means removing the React route, the entries in `scripts/site-content.mjs` and the two nginx 301 lines together.
