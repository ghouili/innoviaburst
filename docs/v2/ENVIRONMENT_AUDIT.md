# InnoviaBurst V2 — Environment Audit

## 1. Where this runs

**Cloud.** A private Linux VM in Anthropic's cloud, not Walid's desktop. The desktop workstation (D:\claude-ultimate-workstation) was not reachable: the device bridge reported "device not connected" and no Chrome extension was connected.

| Resource | Value |
|---|---|
| OS | Ubuntu 24.04.5 LTS, kernel 6.18, x86_64 |
| CPU | 2 vCPU, Intel Xeon @ 2.10 GHz |
| RAM | 7.8 GB, no swap |
| GPU | **None** (`/dev/dri` absent, no NVIDIA) |
| Disk | 61 GB free |
| Persistence | Files kept up to ~30 days. Background processes stop a few minutes after each reply |

## 2. Network

All outbound HTTPS goes through a TLS proxy.

| Host | Result |
|---|---|
| registry.npmjs.org, pypi.org | 200 |
| download.blender.org | 200 (Blender 5.2.5 downloaded, 384 MB, checksum OK) |
| cdn.jsdelivr.net | 200 |
| github.com (git over session proxy) | clone/fetch OK, **push refused** |
| innoviaburst.com (live, Cloudflare) | 200, serves `/en`, `/fr` prerendered pages |
| fonts.googleapis.com root | 404 on bare root (normal). Fonts are self-hosted in repo anyway |

## 3. Toolchain

Node 22.23.5 · npm 10.9.9 · pnpm 10.28 · yarn 1.22 · bun 1.4.4 · Python 3.13.18 · git 2.43 · gh 2.89 (token invalid) · Docker 29.9 · ffmpeg 6.1.1 · ImageMagick 6.9.12 · Chrome for Testing 158 · Playwright 1.63 (+ its ffmpeg installed) · Blender 5.2.5 LTS (installed for this audit at `/home/claude/blender-dl`) · gltf-transform 4.5.1.

## 4. Graphics in this VM

- WebGL 2 works through SwiftShader/llvmpipe (CPU). Good enough for correctness screenshots and visual regression.
- No WebGPU, no real GPU timing. Performance budgets (60 fps, GPU memory, shader cost) **must be measured on a real device**: the desktop, a mid-range Android, and an iPhone.
- Cycles renders on CPU only. Fine for previews and small stills, too slow for final hero renders or turntables.

## 5. Repository access

| Item | Finding |
|---|---|
| Repo | `ghouili/innoviaburst` (public) |
| Branches | `production` (live, 30 Aug 2026) · `feat/ssr-seo-rearchitecture` (27 Aug 2026, merged into production's stack) · `development` (stale, 31 Dec 2025, default branch) |
| Read | OK |
| Push | **Refused**. Claude GitHub App is not installed for this repo |
| Fix | Install the Claude GitHub App on the repo (github.com/apps/claude) or reconnect GitHub in claude.ai Connectors |

## 6. Production site architecture (branch `production`)

- **Stack:** Vite 5 + React 18 + TypeScript, Tailwind 3 + shadcn/Radix UI, **Vike 0.4.235** prerender (static HTML per route).
- **Output:** 44 prerendered HTML files in `dist/client`. Build verified green in this audit.
- **Languages:** EN + FR via i18next, URL prefixes `/en`, `/fr`. nginx negotiates `/` and 301s legacy unprefixed URLs.
- **Routes:** home, about, automations, industries, works, work/:slug, resources, training, trust, subprocessors, privacy, cookies, terms, offer `/:slug`, landing pages `/lp/mvp`, `/lp/ai-automation`, coming-soon, 404.
- **SEO:** react-helmet-async, `src/seo/jsonld.ts` + `org-facts.ts`, hreflang en/fr/x-default, generated sitemap, robots.txt, `llms.txt`, OG image, `verify:seo` and `verify:jsonld` scripts.
- **QA scripts already present:** `qa:axe`, `qa:lh`, `qa:titles`, `qa:consent`, `qa:static`, `qa:status`.
- **Integrations:** EmailJS lead capture (public keys in committed `.env`, guarded by `check-env-secrets.mjs`), scheduling link, cookie consent, Meta pixel / LP tracking.
- **Fonts:** Inter 400–800 self-hosted woff2.
- **3D:** none. Three.js / R3F were removed when moving from `development` to `production`.
- **Deploy:** GitHub Actions `deploy.yml` runs **only on push to `production`** (or manual dispatch) → SSH to VPS → `deploy.sh` resets to `origin/production`, builds, nginx serves `dist/client`. Cloudflare in front.
- **Lint:** 4 errors / 10 warnings already present on `production` (SeoHead, textarea, meta-pixel). Not caused by V2.

## 7. How V2 stays away from production

1. Work only on `v2/*` branches. Deploy triggers only on `production`, so nothing ships by accident.
2. Lab code lives in `labs/v2/` with its own `package.json`. It is outside `src/`, `pages/`, TypeScript `include` and ESLint's `.ts/.tsx` scope. Verified: production build output is identical (44 pages, no `labs` files in `dist`).
3. Never run `workflow_dispatch` on `deploy.yml`.
4. For a shareable preview, add a separate preview deploy (e.g. a `v2.` subdomain or Cloudflare Pages) later, with `noindex`. Not set up here.
