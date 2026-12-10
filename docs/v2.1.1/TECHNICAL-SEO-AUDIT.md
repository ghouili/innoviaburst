# InnoviaBurst V2.1.1: technical SEO and crawler access audit

- Date: 2026-12-10. Live site https://innoviaburst.com (Cloudflare in front), production commit 9a3ea23. Repo: `D:\InnoviaBurst\DEV\final version\v2.1\` (HEAD bee473b, which contains 9a3ea23).
- Method: read-only. Sequential `curl` and Node `fetch` requests (about 290 in total), no browser. Nothing in the repo, the server, DNS or Cloudflare was changed.
- `scripts/check-links.mjs` was run against live from a scratch copy that held only the `dist/client/**/index.html` files, because the script writes `docs/v2.1/evidence/checks/links.json` into the repo.

## 1. Summary

The page-level SEO markup is clean and consistent. Every sitemap URL has one self-referencing canonical, reciprocal en/fr hreflang with x-default, og:url equal to the canonical, an OG image, one h1, valid JSON-LD and no mixed content. **The server is the problem.** The live nginx serves every page at a trailing-slash URL that is never the canonical. Unknown URLs and legacy URLs answer 200 with the root redirect stub. Cloudflare returns 403 to GPTBot, ClaudeBot and PerplexityBot while robots.txt says `Allow`. All three server-side issues are fixed in nginx alone. The application, generators and sitemap need no change.

**Canonical format recommendation: no trailing slash** (`/en/capabilities`). The exceptions are the locale homes `/en/` and `/fr/`, which keep the slash. This is already what the canonicals, hreflang, og:url, sitemap `<loc>`, all 842 internal links, llms.txt and the preview server / CI use. Only nginx disagrees.

## 2. Findings

| # | Sev | Finding | Evidence (live, 2026-12-10) | Fix location |
|---|-----|---------|-----------------------------|--------------|
| F1 | **P0** | Every indexable URL except the two locale homes redirects away from its own canonical. `/en/capabilities` (canonical, in the sitemap, linked internally) answers `301 → /en/capabilities/`. The slash URL answers 200 and declares canonical `/en/capabilities`, so the canonical points at a redirect: a canonical/redirect loop. Search Console will report these as "Page with redirect" for the sitemap URLs, and the signals conflict. | 36/36 non-home sitemap URLs: `301 → …/` then `200`. 36/36 slash variants: `200`, no redirect. Internal hrefs: 842 without a slash, 0 with one. | nginx `location /` (`try_files $uri $uri/ /index.html` makes nginx add the slash). See §4. |
| F2 | **P1** | Soft 404s. Any unknown URL answers **200** with the root stub page (`<title>InnoviaBurst</title>`, no canonical, `meta refresh 1; url=/en/`). Search engines see an infinite URL space that "redirects" to the home page. | `/this-page-does-not-exist`, `/en/does-not-exist`, `/fr/nope`, `/en/capabilities/xyz`, `/wp-login.php`: all `200`, stub page. | nginx `location /` fallback `/index.html`, plus missing `error_page 404`. §4. |
| F3 | **P1** | Legacy flat URLs are not 301'd. All 21 entries of `legacyRedirects()` answer 200 with the root stub, whose meta-refresh sends visitors to `/en/` instead of the matching page. Link equity from old URLs is lost or sent to the home page. | `/about`, `/contact`, `/capabilities`, `/works`, `/work`, `/work/sabboura`, `/ai-ops-sprint`, `/coming-soon`, … all `200`, title "InnoviaBurst", no canonical. | nginx: the 21 `location =` blocks from `nginx.prod.conf` are missing in the live file. §4. |
| F4 | **P1** | Cloudflare blocks **PerplexityBot** (a search/answer crawler) with 403, so the site cannot appear in Perplexity's index. robots.txt explicitly allows it. | UA `PerplexityBot/1.0`: `/en/capabilities/` **403** `text/plain` "Your request was blocked." (`Server: cloudflare`, 25 bytes). robots.txt itself: 200. | Cloudflare dashboard (Security → Bots / AI Crawl Control / WAF custom rules). Owner decision. §5. |
| F5 | P2 | robots.txt contradicts Cloudflare and llms.txt. robots.txt says `Allow` for GPTBot, but Cloudflare 403s GPTBot and ClaudeBot. llms.txt says "do not use for model training without written consent". The policy is stated three different ways. | GPTBot **403**, ClaudeBot **403**. robots.txt: `User-agent: GPTBot / Allow: /`. llms.txt "Indexing policy". | `public/robots.txt` + Cloudflare. §5 has a proposed policy (not applied). |
| F6 | P2 | robots.txt uses the obsolete `Claude-Web` token. It omits ClaudeBot, Claude-SearchBot, Claude-User, ChatGPT-User, Perplexity-User, Google-Extended and Applebot-Extended. Behaviour is the same today (`*` allows all), but the file does not express any training opt-out. | Live robots.txt has the same content as the repo `public/robots.txt` (the diff shows only CRLF/LF). It is not Cloudflare-managed. | `public/robots.txt`. |
| F7 | P2 | Cloudflare Email Obfuscation rewrites `mailto:` links on the React pages into `/cdn-cgi/l/email-protection#…` plus `email-decode.min.js`. Crawlers without JS do not see the contact address in those links, and check-links reports them as 404 (80 "problems", all of this kind). V2 pages (home, contact, about, capabilities, works) keep `contact@innoviaburst.com` in raw HTML. | check-links: 45 pages, 1828 internal links, **0 real broken links**. All 80 problems are `/cdn-cgi/l/email-protection…` on ai-ops-sprint, automation-build, automations, cookies, industries, lp/ai-automation, mvp-launch, privacy, resources, subprocessors, terms, training, trust. | Cloudflare → Scrape Shield → Email Address Obfuscation: off. Alternatively, wrap the address in `<!--email_off-->…<!--/email_off-->`. |
| F8 | P2 | `/` answers 200 with a JS + meta-refresh stub (1 s to `/en/`) instead of the intended locale-negotiated 302. Not harmful, but the page is thin and indexable and has no canonical. `Accept-Language: fr` still gets the same 200 (no Vary). | `GET /` → 200, `Vary: accept-encoding`. `nginx.prod.conf` has `location = / { return 302 /$ib_lang/; }`. | nginx `location = /` (§4, optional block B5). |
| F9 | P2 | `/en` and `/fr` currently 301 to `/en/` and `/fr/`, which is correct. Once `location /` changes to `try_files $uri $uri/index.html =404`, `/en` would answer **200** (a duplicate of `/en/`) unless an explicit redirect is added. `nginx.prod.conf` lacks it. | Live `/en` → 301 `/en/` (it comes from the `$uri/` that is being removed). | nginx: `location = /en`, `location = /fr` (§4). Also `scripts/preview-server.mjs`, for parity. |
| F10 | P2 (out of SEO scope) | HTML responses carry **no security headers**. The live `location /` sets `add_header Cache-Control`, which cancels every server-level `add_header`. | `curl -I /en/capabilities/`: only `Cache-Control: no-cache` and `last-modified`. No CSP, X-Frame-Options, nosniff or Referrer-Policy. | Separate change. **Do not** bundle the enforced CSP from `nginx.prod.conf` with the routing change (§4, risk). |
| F11 | P3 | Duplicate URLs `/index.html` and `/en/index.html` answer 200. `/en/index.html` carries canonical `/en/`, so the risk is low. | `/en/index.html` 200, canonical `/en/`. | Optional nginx rule (§4, B7). |
| F12 | P3 | 404 pages are reachable with 200: `/en/404/` and `/404.html`. Both are `noindex`, so the impact is low. | `/en/404` → 301 → `/en/404/` 200 noindex. `/404.html` 200 noindex. | Optional nginx rule (§4, B6). |
| F13 | P3 | Titles longer than 60 characters: `/en/about` (64) and `/fr/about` (71). `/en/works` "Work · InnoviaBurst" is short (19). Meta descriptions longer than about 160 characters: `/en/about` 182, `/en/capabilities` 171, `/fr/` 185, `/fr/about` 239, `/fr/capabilities` 198, `/fr/work/sabboura` 164, `/fr/training` 165. All titles are unique. | Crawl results. | `labs/v2/i18n` / page meta (copy). |
| F14 | P3 | `HowTo` (offer pages, training) and `FAQPage` JSON-LD no longer earn rich results on Google for a site like this: HowTo results were retired, and FAQ results are limited to authoritative government/health sites. The markup is harmless but adds nothing. | JSON-LD types per page (§3). | Optional cleanup in the React JSON-LD. |
| F15 | P3 | Extra hop for www + slash: `https://www…/en/capabilities` → apex `/en/capabilities` → `/en/capabilities/` (2 hops). This becomes 1 hop after F1 is fixed. `http://www` → `https://innoviaburst.com/` works (one transient connect timeout on the first try, fine on retry). | Host checks (§3). | Fixed by F1. |

## 3. Evidence detail

### 3.1 Sitemap URLs (38: 19 en + 19 fr)

- Status: all 200, after one 301 hop for the 36 non-home URLs (F1). The final URL always has a slash.
- Canonical: exactly 1 per page, equal to the sitemap `<loc>` (no slash).
- hreflang: en + fr + x-default on every page. x-default = the en URL. All targets are sitemap URLs. **0 non-reciprocal pairs**.
- og:url = the canonical on every page. og:image, og:title, og:description and twitter:card are present. `<html lang>` matches the locale.
- robots meta: none on indexable pages (indexable by default). 404 pages: `noindex`.
- h1: exactly 1 on every page. Titles are unique across all 38.
- Mixed content: 0 `http://` asset references.
- JSON-LD (parsed, 0 errors): every page has `Organization+ProfessionalService`, `WebSite` and `BreadcrumbList`. Additional types:
  - Home: `Service`
  - About: `Person`, `AboutPage`
  - Capabilities: `Service`
  - Offer pages: `Service`, `FAQPage`, `HowTo`
  - Training: `Service`, `FAQPage`, `HowTo`, `Course`
  - Automations: `FAQPage`, `ItemList`
  - Resources: `ItemList`
  - Trust, privacy, cookies, terms: `WebPage`
- Sitemap: 38 `<loc>`, no slash except `/en/` and `/fr/`. Served as `text/xml`. noindex routes (`/lp/*`, `/404`) are correctly excluded.

### 3.2 Trailing-slash consistency

| Signal | Form | Source |
|---|---|---|
| canonical (V2 pages) | no slash | `labs/v2/vite.config.js` + `scripts/integrate-v2.mjs` `mapPath()` |
| canonical (React pages) | no slash | `src/components/SeoHead.tsx` → `localizedPath()` |
| hreflang / og:url | no slash | same |
| sitemap `<loc>` | no slash | `scripts/generate-sitemap.mjs` ← `sitemapRoutes()` |
| internal `<a href>` | no slash (842/842) | integrate-v2 `mapPath`, React router links |
| llms.txt | no slash | `public/llms.txt` |
| preview server / CI | serves no-slash with 200 | `scripts/preview-server.mjs` (`try_files $uri $uri/index.html`) |
| intended nginx | serves no-slash with 200 | `nginx.prod.conf` `location /` |
| **live nginx** | **301 → slash** | live `try_files $uri $uri/ /index.html` |

### 3.3 Host and scheme

- `http://innoviaburst.com/` → 301 `https://innoviaburst.com/` (OK).
- `https://www.innoviaburst.com/…` → 301 to the apex with the path kept (OK).
- `http://www.innoviaburst.com/` → 301 `https://innoviaburst.com/` (OK; first attempt timed out once, retry fine).
- HSTS is off (intended, per the config comment).

### 3.4 Rendering without JS/WebGL (raw HTML)

| Page | Words of text | contact@ in raw HTML | "Tunis" | "SUARL" | Notes |
|---|---|---|---|---|---|
| /en/ | 1232 | yes | 8 | 1 | services (automation, MVP) in text; noscript hero poster |
| /en/capabilities | 790 | yes | 2 | 1 | services fully in text |
| /en/contact | 467 | yes (5) | 2 | 1 | `<form>` present in HTML |
| /en/about | 524 | yes | 6 | 2 | |
| /en/works | 694 | yes | 6 | 1 | |
| /en/ai-ops-sprint | 1166 | 1 raw, 2 obfuscated | 3 | 1 | Cloudflare email obfuscation (F7) |
| /fr/contact | 475 | yes (5) | 2 | 1 | |

Services, company identity (InnoviaBurst SUARL, Tunis) and contact details are present in the static HTML. Nothing important depends on JS or WebGL. The only gap is F7.

### 3.5 Link check (`check-links.mjs` against live)

`pages 45 · internal links checked 1828 · problems 80 · external links 9`. All 80 problems are Cloudflare `/cdn-cgi/l/email-protection` links (F7). There are zero real broken internal links and zero missing `#anchors`. Contact `?goal=` intents are valid on `/en/capabilities` and `/fr/capabilities`.

## 4. nginx: live vs `nginx.prod.conf`, and the minimal change set

### 4.1 Diff (behaviour)

| Item | Live | `nginx.prod.conf` | Needed |
|---|---|---|---|
| `location /` | `try_files $uri $uri/ /index.html; add_header Cache-Control "no-cache" always;` | `try_files $uri $uri/index.html =404;` + full header set incl. **enforced CSP** | try_files without the `/index.html` fallback. **Keep the live headers in this change.** |
| `error_page 404` + localized 404 | absent | `error_page 404 $ib_404;` (a `map`, which needs the http context) + 2 internal locations | yes. Use server-level `set`/`if` instead of a `map`, so all edits stay inside the server block |
| 21 legacy `location =` 301s | absent | present | yes (single hop to the final no-slash URL) |
| `location = /` 302 negotiation | absent (200 stub) | present (`map` based) | optional (F8). `if`-based version below needs no map |
| `/en`, `/fr` → `/en/`, `/fr/` | implicit via `$uri/` | **missing** | yes (F9) |
| trailing slash → no slash 301 | absent (opposite behaviour) | **missing** (serves both forms 200) | yes |
| `^~ /models/`, `= /lead-ok`, `= /lead-fail` | present (V2.1) | present | keep untouched |

### 4.2 Proposed blocks (for `scripts/server/apply-nginx-v2.1.sh`, inside the innoviaburst.com 443 server block only)

The current script replaces named `location` blocks. B1 is two server-level directives, not a location, so the cleanest extension is one marked region: `# BEGIN innoviaburst v2.1.1 seo` … `# END innoviaburst v2.1.1 seo`. Insert it immediately above `location / {`, replace it whole on rerun, and handle `location /` as one more named block (spec `location /`, matched exactly so that `location /models/`-style prefixes do not match). Nothing outside the innoviaburst.com HTTPS block, and nothing in the n8n server, is touched.

```nginx
# BEGIN innoviaburst v2.1.1 seo
    # B1. localized 404 body with a REAL 404 status (server-level set/if is evaluated on the
    #     original URI, before location matching; no http-level map needed)
    set $ib_404 /en/404/index.html;
    if ($uri ~ ^/fr(/|$)) { set $ib_404 /fr/404/index.html; }
    error_page 404 $ib_404;
    location = /en/404/index.html { internal; add_header Cache-Control "no-cache" always; add_header X-Robots-Tag "noindex" always; }
    location = /fr/404/index.html { internal; add_header Cache-Control "no-cache" always; add_header X-Robots-Tag "noindex" always; }

    # B2. locale homes keep their slash
    location = /en { return 301 /en/$is_args$args; }
    location = /fr { return 301 /fr/$is_args$args; }

    # B3. canonical form has NO trailing slash: /en/x/ -> /en/x (one hop, query kept)
    location ~ ^/(en|fr)/(.+)/$ { return 301 /$1/$2$is_args$args; }

    # B4. legacy flat URLs -> final URL, single hop (must equal legacyRedirects() in scripts/site-content.mjs)
    location = /about            { return 301 /en/about; }
    location = /capabilities     { return 301 /en/capabilities; }
    location = /lab              { return 301 /en/lab; }
    location = /contact          { return 301 /en/contact; }
    location = /work/sabboura    { return 301 /en/work/sabboura; }
    location = /automations      { return 301 /en/automations; }
    location = /resources        { return 301 /en/resources; }
    location = /industries       { return 301 /en/industries; }
    location = /trust            { return 301 /en/trust; }
    location = /subprocessors    { return 301 /en/subprocessors; }
    location = /privacy          { return 301 /en/privacy; }
    location = /cookies          { return 301 /en/cookies; }
    location = /terms            { return 301 /en/terms; }
    location = /works            { return 301 /en/works; }
    location = /ai-ops-sprint    { return 301 /en/ai-ops-sprint; }
    location = /automation-build { return 301 /en/automation-build; }
    location = /mvp-launch       { return 301 /en/mvp-launch; }
    location = /work             { return 301 /en/works; }
    location = /work/professional-services-client-onboarding { return 301 /en/works; }
    location = /work/saas-support-ticket-triage              { return 301 /en/works; }
    location = /coming-soon      { return 301 /en/; }
    # legacy URLs typed with a slash (/about/) -> same targets, one hop
    location ~ ^/(about|capabilities|lab|contact|automations|resources|industries|trust|subprocessors|privacy|cookies|terms|ai-ops-sprint|automation-build|mvp-launch|work/sabboura)/$ { return 301 /en/$1; }
    location ~ ^/(works?|work/professional-services-client-onboarding|work/saas-support-ticket-triage)/$ { return 301 /en/works; }

    # B5 (optional, F8). / negotiated per visitor, 302 never 301. Only `return` inside `if` (safe)
    location = / {
        add_header Vary "Accept-Language, Cookie" always;
        add_header Cache-Control "no-cache, no-store, must-revalidate" always;
        if ($cookie_locale ~* ^fr)         { return 302 /fr/$is_args$args; }
        if ($cookie_locale ~* ^en)         { return 302 /en/$is_args$args; }
        if ($http_accept_language ~* ^fr)  { return 302 /fr/$is_args$args; }
        return 302 /en/$is_args$args;
    }

    # B6 (optional, F12). the 404 pages themselves are not addressable with a 200
    location ~ ^/(en|fr)/404(/.*)?$ { return 404; }
    location = /404.html { return 404; }
# END innoviaburst v2.1.1 seo

    # B0. REPLACES the live `location /` (riskiest change): no SPA fallback, no slash-adding `$uri/`
    location / {
        add_header Cache-Control "no-cache" always;   # same header as live today; nothing else changes
        try_files $uri $uri/index.html =404;
    }
```

Notes:

- With B0, `/en/capabilities` is served from `/en/capabilities/index.html` with 200 and no redirect. `/en/` still works because `try_files` accepts the directory `$uri` (it ends with a slash) and `index index.html` serves the page.
- B3 cannot catch assets: `^~ /assets/`, `/models/` and `/fonts/` stop regex matching, and asset URLs never end in `/`. B3 never matches `/en/` or `/fr/`, because `(.+)` must be non-empty.
- B6 uses `return 404`, which then runs `error_page`. The exact-match internal locations win for the internal redirect, so no loop occurs.
- B7 (optional, F11): `if ($request_uri ~ "^/((en|fr)/)?index\.html$") { return 301 /$1; }` at server level. Use `$request_uri`, never a `location` on `index.html`: the `index` module redirects internally to `…/index.html`, and a location there would loop.
- Keep `nginx.prod.conf` in the repo in sync: add B2, B3 and the slash variants of B4, and keep its `map` version if preferred. `scripts/check-dist.mjs` compares the legacy list, so update it if the regex lines are added. `scripts/preview-server.mjs` should also 301 `…/` → no slash, and `/en` → `/en/`, so CI keeps mirroring production.
- **Do not** carry over the enforced CSP and the other headers from `nginx.prod.conf`'s `location /` in the same change. Live HTML has no CSP today (F10). Enforcing it for the first time could break Cloudflare-injected scripts (`/cdn-cgi/…` is same-origin, but Web Analytics or Rocket Loader, if enabled, are not) and Meta Pixel paths. Ship it separately after a Report-Only period on live.

### 4.3 Risk and safe test plan for B0 (the `location /` change)

Risk: one wrong `try_files` line turns every page into a 404, or loops. Because `add_header` is location-scoped, any header change also changes what every HTML response carries.

1. **Pre-flight on the server.** Back up the site file the way the existing apply script does. Check that `nginx -T | grep -n "location /\b"` shows exactly one `location /` in the innoviaburst.com 443 block. Check that `/var/www/innoviaburst/dist/client/en/404/index.html` and `/fr/404/index.html` exist.
2. **Dry run** with the extended script (diff only), and review that the diff touches only the innoviaburst.com HTTPS block.
3. **Apply**: `nginx -t` (the script restores the backup on failure), then reload.
4. **Origin smoke test right after the reload.** Use `curl -sk --resolve innoviaburst.com:443:127.0.0.1 -o /dev/null -w '%{http_code} %{redirect_url}'`, so Cloudflare is bypassed. **Restore the backup automatically if any line fails.** Expected results:
   - All 38 sitemap URLs: **200**, no redirect.
   - `/en/capabilities/`: **301** → `/en/capabilities`.
   - `/en`: **301** → `/en/`.
   - `/about`, `/work`, `/coming-soon`: **301** to the `legacyRedirects()` target, single hop.
   - `/en/does-not-exist`: **404**, English body. `/fr/nope`: **404**, French body. `/wp-login.php`: **404**.
   - `/models/burst-1`: 200 `model/gltf-binary`. `POST /lead-ok`: 204. `/assets/<a current hashed js>`: 200.
   - `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/favicon.ico`, `/og/innoviaburst-en.jpg`, `/posters/hero-dark.webp`, `/site.webmanifest`: 200.
   - `/`: 200 (stub) or 302 (if B5 is included).
   - `n8n.innoviaburst.com`: unchanged status.
5. Then the same list through Cloudflare. Purge the Cloudflare cache for the HTML and redirect URLs if any stale 301 or 200 shows up (HTML is `cf-cache-status: DYNAMIC` today, so none is expected).
6. Run `node scripts/check-links.mjs https://innoviaburst.com` from a scratch copy, and `scripts/qa-status.mjs` if it accepts a base URL. Expect 0 problems apart from F7.
7. Search Console: resubmit the sitemap, run URL Inspection on `/en/capabilities` (now 200, user canonical = Google canonical), and watch "Page with redirect" and "Soft 404" fall over 2 to 4 weeks. Legacy URLs should move to "Page with redirect".
8. Rollback: `cp -p <backup> <site file> && nginx -t && systemctl reload nginx` (already printed by the script).

## 5. Crawler access

Fetched with spoofed user agents from a non-whitelisted residential IP. Cloudflare verifies real crawlers by IP/signature, so these results show the **UA-based rules** only. Verified crawlers may be treated differently: verification is limited. Check Cloudflare → Security → Events (filter by user agent) to confirm what real crawlers receive.

| User agent | robots.txt | `/en/capabilities/` | Purpose |
|---|---|---|---|
| Googlebot | 200 | **200** | Search |
| Bingbot | 200 | **200** | Search (also feeds Copilot and ChatGPT search partly) |
| OAI-SearchBot | 200 | **200** | ChatGPT search index |
| ChatGPT-User | 200 | **200** | User-triggered fetch |
| Claude-SearchBot / Claude-User | n/a | **200** | Claude search / user fetch |
| Perplexity-User | n/a | **200** | User-triggered fetch |
| Applebot | n/a | **200** | Siri/Spotlight search |
| Google-Extended | 200 | 200 | Robots token only. Google never crawls with this UA, so the HTTP result is meaningless; only robots.txt matters |
| **PerplexityBot** | 200 | **403** "Your request was blocked." (Cloudflare) | **Search** index for Perplexity |
| **GPTBot** | 200 | **403** (Cloudflare) | Training |
| **ClaudeBot** | 200 | **403** (Cloudflare) | Training |

No JS challenge pages ("Just a moment") were seen; the blocks are plain 403s. The live robots.txt has the same content as the repo version and is not Cloudflare-managed.

**Search access vs training opt-out.** Search/answer crawlers (Googlebot, Bingbot, OAI-SearchBot, Claude-SearchBot, PerplexityBot, Applebot) decide visibility and citations. Training crawlers or tokens (GPTBot, ClaudeBot, Google-Extended, Applebot-Extended, CCBot, meta-externalagent) do not affect search ranking. Blocking `Google-Extended` does not affect Google Search or AI Overviews.

**Recommended robots.txt policy (not applied; the owner decides the training section).** It matches llms.txt ("no training without written consent") and the current Cloudflare blocks:

```
User-agent: *
Allow: /

# Search and answer engines: allowed (citations and links back)
User-agent: Googlebot
User-agent: Bingbot
User-agent: OAI-SearchBot
User-agent: ChatGPT-User
User-agent: Claude-SearchBot
User-agent: Claude-User
User-agent: PerplexityBot
User-agent: Perplexity-User
User-agent: Applebot
Allow: /

# Model training: OWNER DECISION. Shown as opt-out, to match /llms.txt.
User-agent: GPTBot
User-agent: ClaudeBot
User-agent: Google-Extended
User-agent: Applebot-Extended
User-agent: CCBot
User-agent: meta-externalagent
Disallow: /

Sitemap: https://innoviaburst.com/sitemap.xml
```

Remove the obsolete `Claude-Web` group. In Cloudflare, **allow PerplexityBot** if Perplexity visibility is wanted; it is a search crawler. If the owner chooses opt-out, keep the GPTBot and ClaudeBot blocks, which then agree with robots.txt. If the owner opts in to training, change both robots.txt and the Cloudflare rule. Keep `robots.txt` reachable for all agents, as it is now.
