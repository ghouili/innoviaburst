# Facturra fact check (plus Tnajem and Fresh Tenancy)

Date: 10 Dec 2026. Read-only. The only file written is this report. Nobody was contacted and no forms were submitted. Live checks: 1 request each to facturra.com, tnajem.com, freshtenancy.com and innoviaburst.com/en/works/.

Input: `D:\InnoviaBurst\DEV\final version\v2.1\docs\v2.1.1\COMMERCIAL-CREDIBILITY-AUDIT.md` (rows c, a, i).

---

## 1. Where Facturra lives on this machine

`D:\work\Startups\facturra\` holds:

| Folder | What it is | Last commit |
|---|---|---|
| `facturra-ai-ease\` | The **marketing site** (package name `facturra-web`). This is what facturra.com serves. | 5 Jun 2026, author `ghouili`. The first commits are "Lovable template: tanstack_start_ts" and `gpt-engineer-app[bot]` (246 commits in total). |
| `FacturaV2\` | The **invoicing application** (package `facturra-v2` 2.0.0). It is not deployed. | All 3 commits are dated **10 Dec 2026** (12:51 to 15:49). |
| `docs\` | `facturra-partner-onepager.pdf` (5 Jun 2026) and `facturra-plan-financier-v2.pdf/.docx` (13 Jul 2026) | n/a |
| `stitch_facturra_next_gen_invoicing_platform\` | Google Stitch design export and engineering handoff | n/a |

No Facturra source exists inside InnoviaBurst folders. The only InnoviaBurst file is the marketing draft `D:\InnoviaBurst\Marketing\Lean-Client-Acquisition\dept\content\case-study-facturra.md`.

## 2. Verified stack

### 2a. facturra.com (marketing site): TanStack Start + Vite on Cloudflare Workers. Not Next.js.
- `facturra-ai-ease\README.md:10-15`: "TanStack Start (React 19, SSR)", "Vite 7", "Tailwind CSS 4", "i18next", "Déploiement : **Cloudflare Workers**", "Gestionnaire de paquets : **Bun**".
- `facturra-ai-ease\package.json`: `@tanstack/react-start ^1.167.14`, `@tanstack/react-router ^1.168.0`, `react ^19.2.0`, `vite ^7.3.1` (dev), `tailwindcss ^4.2.1`, `@cloudflare/vite-plugin ^1.25.5`, Radix UI / shadcn, `zod ^4.4.1`, i18next.
- `vite.config.ts` uses `cloudflare()` and `tanstackStart()`. `wrangler.jsonc`: `"name": "facturra"`, `"main": "@tanstack/react-start/server-entry"`.
- Backend: none beyond the site itself. `src\server\contact.functions.ts`: "Mock contact form submission… No persistence, no email" and "TODO(facturra): wire to real CRM (HubSpot) + transactional email (Resend)." `src\routes\api\contact.ts` uses an in-memory rate limiter and an email **stub** (`src/lib/email.ts`).
- Live check (`curl https://facturra.com/`, 200): `Server: cloudflare`, `x-deployment-id` header, `$_TSR` markers (TanStack Router SSR), Vite-hashed assets `/assets/main-FNbgeH0p.js` and `/assets/index-DMszZGy7.js`. No `_next/` and no `__NEXT_DATA__`. **Confirmed: TanStack Start / Vite / React 19 on Cloudflare.**
- Hosting claim: the site says "OVHcloud Roubaix" (`fr.json:161`, `demo.tsx:84`), but the site itself runs on Cloudflare Workers. No app code on OVH exists yet.

### 2b. FacturaV2 (the product): Next.js 15 + PostgreSQL. Not deployed. No MongoDB.
- `FacturaV2\package.json`: `next ^15.3.0`, `react ^19.1.0`, `@prisma/client ^6.6.0` / `prisma ^6.6.0`, `pdf-lib ^1.17.1`, `decimal.js`, `@aws-sdk/client-s3`, `ioredis`, `zod ^3.24.2`, `tailwindcss ^3.4.17`, Vitest 3, Playwright 1.51.
- `README.md:72-79`: "Next.js 15 (App Router), React 19, TypeScript strict, Tailwind CSS v3", "PostgreSQL 16 + Prisma ORM", "PDF/A-3 (`pdf-lib`) avec pièce jointe embarquée `factur-x.xml` (CII UN/CEFACT EN 16931)", "S3/MinIO… Redis optionnel", "Gemini API… optionnel", "Docker & Docker Compose".
- `prisma\schema.prisma:6`: `provider = "postgresql"`.
- `docs\FINAL_RELEASE_VERDICT.md:69-73`: Local dev **GO**. Internal staging **CONDITIONAL GO**. Public beta **CONDITIONAL GO**. Commercial production **NO-GO (Not Yet)**. PA/PPF connectivity **NO-GO (Intentionally Deferred)**. Line 79: "Existing `facturra.com` production website was **never touched**." Line 80: "Zero external deployments".
- `docs\DEPLOYMENT_READINESS.md:92`: Docker runtime "UNVERIFIED".

**Conclusion:** no Facturra codebase uses MongoDB or Node/Express as a separate backend. "Next.js" is true only of the unreleased V2 app. The public site is TanStack Start/Vite.

## 3. Implemented vs planned

| Feature | Status in code | Evidence |
|---|---|---|
| Factur-X generation (PDF/A-3 + embedded CII XML, EN 16931 profile) | **Implemented in FacturaV2 (unreleased).** Structural checks only, not certified. | `docs\FACTURX_VALIDATION_REPORT.md:157` "generates well-formed, mathematically reconciled UN/CEFACT CII Factur-X EN 16931 XML". `:149` "We do NOT falsely claim full veraPDF PDF/A-3b certification today." `:126`: veraPDF and the official EN 16931 XSD/Schematron were **not** run. |
| CII XML | Implemented (it is the Factur-X payload) | `src\lib\documents\facturx.ts` |
| UBL generation | **Not implemented.** Only an enum value in the provider interface | `src\lib\integrations\pa-provider.ts:65` `format: 'FACTUR_X' \| 'UBL' \| 'CII'`. No UBL generator in `src\lib\documents\` (only `facturx.ts`, `pdf.ts`). |
| Transmission via a Plateforme Agréée (PA, formerly PDP) | **Not implemented. Mock sandbox only, live path hard-blocked** | `docs\INTEGRATION_STATUS.md:12` "Intentionally Deferred (Mock Sandbox Only)… API returns HTTP `503 LIVE_PA_NOT_CONFIGURED`". `src\app\api\integrations\route.ts:153-157` blocks `transmit_live_pa`, `submit_ereporting_live`, `connect_live_pa`. |
| PPF directory and e-reporting | **Not implemented (simulated)** | `INTEGRATION_STATUS.md:13` "Live PPF directory lookup & e-reporting blocked". `PRD.md:8` "No live connection to government endpoints or real PA operators in this release." |
| Chorus Pro (B2G) | **Not present anywhere** | No match in either codebase |
| Iopole / Docaposte | **No code.** Iopole appears only in marketing copy and in a price quote | No match in `FacturaV2\src`, `FacturaV2\docs` or the marketing site's `src/lib`, `src/server`, `src/routes/api`. `docs\facturra-plan-financier-v2.docx`: "Iopole : 2 000 € signature · 254 € par tranche de 5 000 factures/mois · 18 juin 2026" (a pricing quote, not proof of a signed contract). The local site repo (5 Jun) says the partner PA is "annonce prochaine" (`fr.json:39,110,441`). The **live** site now says "Iopole, immatriculée N°0018" and "Connectée à Iopole, bientôt à Docaposte", so the deployed build is newer than the local repo. |
| FranceConnect Pro onboarding | **Not implemented** | No match. V2 SIRENE lookup is "Locally Simulated" (`INTEGRATION_STATUS.md:14`). |
| Imports from Sage / EBP / Pennylane / QuickBooks | **Not implemented.** CSV and FEC **export** do exist | `INTEGRATION_STATUS.md:17` "Deferred (UI Status `Non connecté`)… portability via… FEC… and CSV exports". |
| AI copilot | Implemented in V2 (optional Gemini server-side, local fallback) | `INTEGRATION_STATUS.md:18` |
| Email, Stripe billing | Deferred | `INTEGRATION_STATUS.md:15-16`, `KNOWN_ISSUES.md:5-6` |
| Core invoicing (quotes, invoices, credit notes, recurring, payments, reminders, VAT reports, FEC export, 10-year archive with SHA-256) | Implemented in V2, local only. 66/66 tests passing | `PRD.md:30-48`, `FINAL_RELEASE_VERDICT.md:61` |

The V2 product docs are explicit: `PRD.md:9` "without claiming regulatory certification or PA accreditation". `FACTURX_VALIDATION_REPORT.md:158`: "Facturra V2 is **not** an accredited French Plateforme agréée (PA) and does **not** perform official fiscal transmission to the PPF or DGFiP."

## 4. Dates

- Launch or pilot dates: **none recorded** in any Facturra doc. The live site shows "Beta privée" plus "25 premiers clients pilotes", "1 800 factures", "4 min 32 s". None of these figures is backed by any data in the repos: the V2 database uses synthetic seed data only (`README.md:104-108`, `FINAL_RELEASE_VERDICT.md:81`), and the marketing site's contact form is a mock.
- Regulatory dates cited by facturra.com (`fr.json:76,358`): reception mandatory for all on 1 Sept 2026; issuing for large companies and ETI on 1 Sept 2026; issuing for TPE/PME/micro on 1 Sept 2027 ("Source : DGFiP, mai 2026"). This matches the published reform calendar as I understand it, but **it was not re-verified against impots.gouv.fr in this check**. The live site still shows "Compte à rebours du mandat Sept 2026…" and "Septembre 2026 arrive vite." (`fr.json:70`). The countdown component (`MandateCountdown.tsx:28`) has an "elapsed" text, but the static HTML still shows the countdown label.
- Financial plan (13 Jul 2026): a 2-year projection with a Year 1 line "Constitution SARL & frais réglementaires 400 €".

## 5. Ownership and legal entity

- Facturra sources never mention InnoviaBurst. The git author is `ghouili` (plus Lovable's bot, and "Facturra Dev" / "Facturra Audit" on V2).
- `facturra-ai-ease\README.md:44`: "Propriétaire — © Facturra SAS."
- Live footer: "© 2026 Facturra SAS · RCS Paris 932 451 089 · TVA FR 12 932 451 089" (`fr.json:495-496`). The privacy page in the same repo gives a **different** number: "Facturra SAS, 12 rue de Trévise, 75009 Paris, RCS Paris 912 345 678" (`src\routes\confidentialite.tsx:46`). Two numbers for one company, one of them placeholder-like, suggest at least one is not real.
- The financial plan budgets the *creation* of a company (a "SARL", not an SAS) in Year 1, which suggests no French entity existed in July 2026.
- `/mentions-legales` is a `PlaceholderPage` (`src\routes\mentions-legales.tsx`). FacturaV2 `KNOWN_ISSUES.md:8` deliberately leaves out RCS/SIREN "until official legal entity metadata is provided".
- **Ownership is not documented.** innoviaburst.com says "Own product", but no source supports or contradicts this. Owner to confirm.

## 6. What the InnoviaBurst site says today

Source files were modified on 10 Dec 2026 at 18:44, during this check. The line numbers below are as of that version.

### Facturra

| Location | EN (current) | FR (current) |
|---|---|---|
| `labs/v2/index.html:185` (home W.01) | `FinTech / E-invoicing, France` · `Own product` | `fr.json:300` "FinTech / Facturation électronique, France" · `fr.json:477` "Produit maison" |
| `labs/v2/index.html:186` | "Factur-X e-invoicing for freelancers and small firms, built for France's 2026 mandate." | `fr.json:301` "La facturation électronique Factur-X pour les indépendants et les petites entreprises, conçue pour l'obligation française de 2026." (output `labs/v2/fr/index.html:187`) |
| `labs/v2/index.html:187` tags | Next.js · Node.js · MongoDB · Factur-X | `fr.json:292-295` (identical) |
| `labs/v2/index.html:188` | status "Live" + "Visit facturra.com ↗" | `fr.json:302` "En ligne" (shared key) + `fr.json:70` "Visiter facturra.com ↗" (output `fr/index.html:189`) |
| `labs/v2/index.html:190-191` | mock aria "Facturra invoices screen…" + "Design illustration, not a screenshot." | `fr.json:71` |
| `labs/v2/work/index.html:37` (Works 01) | same label, kind and description as home | `labs/v2/fr/work/index.html:38` |
| `labs/v2/work/index.html:38` tags | Next.js · Node.js · MongoDB · Factur-X · **OVHcloud** | `fr.json:296` "OVHcloud" |
| `labs/v2/work/index.html:39` | "Live" + "Visit facturra.com ↗" | `fr/work/index.html:40` |
| `labs/v2/capabilities/index.html:51` | Proof: "Facturra · Débarras Aurea" | `labs/v2/fr/capabilities/index.html:52` |
| `labs/v2/i18n/fr.json:69` | orphan key "Simple invoice management for small businesses. Live at facturra.com." (no page uses it) | "Une gestion de factures simple…" |
| `src/i18n/en.json`, `src/i18n/fr.json`, `scripts/site-content.mjs` | **no Facturra mention** | n/a |
| Built output still served: `dist/client/en/index.html:237-239`, `dist/client/en/works/index.html:104-106`, `dist/client/fr/index.html:238-240`, `dist/client/fr/works/index.html:105-107` (built 18:01) | same strings | same |

innoviaburst.com makes **no** claims about PDP/PA, PPF, Chorus Pro, UBL or e-reporting. Its only problems are the stack tags, "Live" with no qualifier, and the dated "2026 mandate" wording.

### Tnajem
- Source is already updated: `labs/v2/index.html:222` desc "Verified tutors run live video classes and students book seats, with contact kept in the app." (`fr.json:316`), `:224` "Public pilot (18+)" (`fr.json:483` "Pilote public (18 ans et +)"), `:225` link tnajem.com. Works: `labs/v2/work/index.html:69-71` same. Tags (`index.html:223`, `work/index.html:70`): **Next.js · Node.js · MongoDB · live video**.
- **The live site and `dist/` still show "Live" / "En ligne"** (`dist/client/fr/works/index.html:139`, and the live /en/works/ shows no "Public pilot" string). Rebuild and deploy needed.
- Truth: tnajem.com returns 200, "Pilote · réservé aux 18 ans et +", "Pendant le pilote, Tnajem est ouvert aux élèves de 18 ans et plus", online payment "Bientôt". Source `D:\work\Startups\New idea claude\9arini-app\LAUNCH_BRIEF.md:29-34`: "Online payments are OFF… Tnajem holds no money, takes no commission today", "Tutors are hand-verified". Stack (`apps/web/package.json` next ^16.4.6, react ^19.3.0; `apps/api/package.json` fastify ^5.12.6; `packages/db` drizzle-orm ^0.45.2 + postgres ^3.4.5; video via **Jitsi**, `apps/web/app/[locale]/live/[id]/page.tsx:15`). **MongoDB is wrong for Tnajem. It uses PostgreSQL.**

### Fresh Tenancy (every freshtenancy.com link)
- Source `labs/v2/work/index.html:79-84`: the link and status have already been removed (`<div class="spec-s"></div>`). Desc "A property and tenancy management platform." (`fr.json:486`), tags React · Node.js · MongoDB, "Own product". It has also been removed from Capabilities Proof in the source.
- Links still present in **built/served** files: `dist/client/en/works/index.html:150` ("Live" + "Visit freshtenancy.com ↗"), `dist/client/fr/works/index.html:151` ("En ligne" + "Visiter freshtenancy.com ↗"), `labs/v2/dist-integrated/work/index.html:147`, `labs/v2/dist-integrated/fr/work/index.html:148`. Also in Capabilities Proof in `labs/v2/dist-integrated/capabilities/index.html:116` and `fr/…:117` (anchor `#fresh-tenancy`). Plus baseline/evidence logs under `docs/v2.1/` (historical, no action).
- The live innoviaburst.com/en/works/ still contains `freshtenancy.com` twice.
- Truth: freshtenancy.com returns 200, `<title>Fuera del Manual</title>`, and no property/tenancy wording. **No Fresh Tenancy source code exists on this machine** (searched `D:\work`, `D:\Walid`, `D:\InnoviaBurst`). The only mentions are in `D:\InnoviaBurst\Marketing\InnoviaBurst-Growth\*`.

## 7. Proposed copy (claims only what is verified)

**Facturra: description** (replaces `index.html:186`, `work/index.html:37`, and `fr.json:301` as a new key)
- EN: "Factur-X invoicing for French freelancers and small firms. The app generates EN 16931 invoices (PDF/A-3 with embedded XML); connection to an approved e-invoicing platform is planned."
- FR: "La facturation Factur-X pour les indépendants et petites entreprises françaises. L'application génère des factures EN 16931 (PDF/A-3 avec XML embarqué) ; le raccordement à une plateforme agréée est prévu."

**Facturra: status** (replaces "Live", as a new key, because "Live" is shared)
- EN: "In development · site live" / FR: "En développement · site en ligne"
- (Alternative if the owner confirms the private beta is real: "Private beta" / "Bêta privée".)

**Facturra: tags**
- Home: `Next.js · PostgreSQL · Factur-X` (the product app). Works: `Next.js · PostgreSQL · Factur-X · TanStack Start (site)`. Or simply `Next.js · PostgreSQL · Factur-X`. Drop `Node.js`, `MongoDB` and `OVHcloud`.

**Facturra: link** keep "Visit facturra.com ↗" only if the owner accepts linking to a site that currently shows the expired countdown, the unverified pilot figures and the conflicting RCS numbers. Otherwise remove the link until facturra.com is fixed.

**Tnajem: tags** `Next.js · Fastify · PostgreSQL · Jitsi` (FR identical except "vidéo en direct" if kept). Description and status are already correct in the source. Optional desc (verified): EN "Students book live video lessons with hand-verified Tunisian tutors. Public pilot, 18+; online payment not yet open." / FR "Les élèves réservent des cours en vidéo avec des profs tunisiens vérifiés un par un. Pilote public, 18 ans et plus ; paiement en ligne pas encore ouvert."

**Fresh Tenancy**: keep it unlinked (as in the source). Status EN "Private" / FR "Accès privé", or remove the entry and change the counts to 9 (`work/index.html:6,32,33`, and the "Six products of our own" line).

After editing: regenerate FR (`labs/v2/i18n/build_fr.py`), rebuild `dist/`, deploy. The live site still serves the old Tnajem "Live" and the freshtenancy.com links.

## 8. Open questions for the owner

1. Who owns Facturra: InnoviaBurst SUARL, Walid personally, or a separate company? Does a "Facturra SAS" exist? If yes, which RCS number is real (932 451 089 or 912 345 678)? The financial plan budgets creating a SARL.
2. Is there a signed contract with Iopole, and an actual integration (none in code)? Is Docaposte real or aspirational? Can "Iopole, immatriculée N°0018" be stated?
3. Is facturra.com's "Beta privée" with "25 pilot companies / 1,800 invoices / 4 min 32 s / 99.9 %" backed by any real data? Nothing on disk supports it.
4. Which app do real beta users (if any) use? FacturaV2 is dated 10 Dec 2026 and not deployed. Is there an older production app not on this machine?
5. Hosting: OVHcloud Roubaix (claimed) vs Cloudflare Workers (actual for the site). Where will the app run?
6. Should innoviaburst.com link to facturra.com before its countdown, legal notice and figures are fixed?
7. Tnajem: confirm the stack tags (PostgreSQL/Fastify/Jitsi), and that it is an InnoviaBurst own product.
8. Fresh Tenancy: what is it, who owns it, where is its code, and should it stay in the list (it affects the "10 projects" count)?
9. Regulatory dates: if any date is shown anywhere, verify it against impots.gouv.fr first. The proposed copy uses none.
