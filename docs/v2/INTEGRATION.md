# V2 in production · integration guide

Branch: `v2/integration` (from `v2/phase1.5-art-direction`). Nothing is deployed.

## How it works
Production stays the Vike pre-rendered React site. V2 takes over the pages it designs and everything else is untouched.

| URL | Served by |
|---|---|
| `/en/`, `/fr/` (home) | V2 |
| `/en/works`, `/en/work/sabboura` | V2 |
| `/en/capabilities`, `/en/lab`, `/en/contact` | V2 (new) |
| `/en/about` | V2 |
| Offers, automations, training, resources, industries, trust, legal, landing pages, 404 | React, unchanged |

Same for `/fr/`. `/` still negotiates the language (cookie, then Accept-Language). The V2 language switch now sets that cookie.

1. `npm run build` runs as before: env check, sitemap, Vike pre-render.
2. `postbuild` now starts with `scripts/integrate-v2.mjs`:
   - builds `labs/v2` in integrated mode (assets under `/assets/v2`, indexable, production EmailJS keys)
   - writes the 14 V2 pages over the matching React pre-renders
   - rewrites every link, canonical and hreflang to production URLs (no trailing slash)
3. The existing `verify-static-assets` and `strip-modulepreload` steps run after it.

What the integration keeps from production:
- **Search titles and descriptions** of home, about and works. These pages already rank, so their titles stay the same, and only the visible design changes.
- **Structured data (JSON-LD).**
  - Home, about and works carry their React JSON-LD unchanged.
  - New pages get the Organization and WebSite blocks plus a BreadcrumbList.
- **`robots.txt` and the sitemap** stay production's own. The sitemap now lists the new routes, and `/works` is indexable.

React side:
- `V2Gate` turns client-side navigation to a V2 URL into a real page load. It never fires on the first load, so there is no loop if V2 is switched off.
- The React navbar adds Capabilities (under Services) and Lab. Offers now points to `/capabilities#offers`, because the new home has no `#offers`.

## Checks run on this branch
- `npm run build`: passes, including `verify-static-assets`.
- `verify:seo` against the local build: **38/38**. `verify:jsonld`: **pass**, 202 blocks, 0 errors.
- `qa:titles`: pass. The baseline is updated only for the new routes.
- Crawl of 17 pages: all 200, 42 internal links checked, no console errors.
- React → V2 navigation (navbar Work, logo) loads the V2 documents.
- `tsc --noEmit` and eslint on the changed React files: clean.
- nginx config parses, checked with crossplane because nginx isn't installed in this environment.
- Rollback build (`IB_SKIP_V2=1`): returns the React pages.

## nginx changes (`nginx.prod.conf`)
- 301s from the flat URLs `/capabilities`, `/lab`, `/contact` and `/work/sabboura` to `/en/...`.
- `/models/` served with a 7-day cache and the `model/gltf-binary` type.
- `Content-Security-Policy-Report-Only` and `Permissions-Policy` on HTML. The CSP only reports for now. Enforce it once a few days of real traffic show no violations, replacing `'unsafe-inline'` with the hashes of the two inline theme scripts.

## Before deploying
1. **Node ≥ 20.19 on the server.** V2 builds with Vite 8. The integration step stops with a clear message on an older Node.
2. The server needs npm registry access the first time, to install `labs/v2` dependencies. The script does this itself.
3. EmailJS: add the production domain to the allowed origins in the EmailJS dashboard, if it isn't there already. The V2 contact form uses the same keys as the React forms.
4. Reload nginx with the new config (`nginx -t` first).
5. Look at a few pages on real phones, especially the home 3D.

## Rollback
- Fast: rebuild with `IB_SKIP_V2=1`, and the React pages return at the same URLs.
- Full: deploy the previous commit.

## Known, not caused by V2
- `/trust-pack.pdf` (linked from TrustPage and TrustSection) does not exist, so it returns 404.

## Still different between the two families
- React pages keep the old logo and colours. The next step is to restyle the React header, footer and tokens to the V2 design system so the whole site looks like one site.
