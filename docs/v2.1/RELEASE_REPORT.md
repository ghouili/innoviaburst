# InnoviaBurst V2.1 · Phase 1 release report

**Status: ready for review. Not deployed.** Nothing has been pushed, merged or deployed. Production still serves
`0495bb8`.

- **Branch:** `v2.1/phase1-stabilization` (local only)
- **Base:** `origin/production` @ `0495bb8`
- **Worktree:** `D:\InnoviaBurst\DEV\final version\v2.1`
- **Prepared:** 2026-12-09
- **Investigation and plan:** `docs/v2.1/PHASE1_PLAN.md`
- **Test notes and corrections:** `docs/v2.1/TEST_NOTES.md`

## 1. What changed

### Stabilization (P1)
- **Content without JavaScript, or when the bundle fails:** every V2 page is fully readable. The reveal animation only starts once the script runs. If the script never boots, the page falls back to plain HTML at `DOMContentLoaded`.
- **Hero poster:** it is real HTML, and its declared size now matches the file (1600×1600), so it no longer shifts the layout. Mobile navigation works without JavaScript. Contact explains the email route instead of looping.
- **Cloudflare email obfuscation:** every `mailto:` on the V2 pages is wrapped in `<!--email_off-->`, so links stay real links.
- **Sculpture states:**
  - A reload mid-page restores the right chapter and its copy.
  - A lost WebGL context clears callouts and the hint. On restore, the studio lighting is rebuilt.
  - The Product chapter is fully built when the visitor lands on it.
  - Without WebGL, the poster scrolls away with the hero.
  - Light theme starts on the light backdrop.
  - A slow model never re-hides copy the visitor is reading.
- **Overlap:**
  - Landscape phones and short tablets keep the sculpture below the header. System moves to the free column, and its heading is no longer cut off.
  - Hero statistics and the figure label fade before they reach the sculpture.
  - On phones, the sculpture follows the hero while it scrolls.
  - The first-visit hint waits for the cookie card.
- **Forms:**
  - **Timeout:** a send gives up after 15 s and offers the same answers by email.
  - **Duplicates:** a second send within 30 s of a success is refused. Only successes count, so a failure can always be retried.
  - **Monitoring:** every failure is reported to your own server log.
  - **Validation:** stricter email check, bounded fields, and markup stripped from the subject.
  - **Focus:** never lost.
  - **`?goal=`:** a malformed value no longer breaks the form. Explicit intents win over saved answers.
  - **French leads:** they arrive with a French subject.
  - **React forms (MVP landing page, Training):** they gain the honeypot and a persistent failure notice with a pre-filled email link.
- **React cookie banner:** usable in French on tablets and landscape phones; side by side only from 1280 px.
- **Build and tooling:**
  - The build runs on Windows (Python detection, UTF-8).
  - Sitemap `lastmod` comes from git history.
  - Lint has 0 errors.
  - QA scripts fail when they should.
  - Stale assertions are updated.

### Commercial clarity (approved decisions applied)
- **Hero:**
  - Eyebrow: "Web · Mobile · Integration · AI".
  - Lede: "We design and build web platforms, mobile apps, and the integrations and AI that connect them."
  - H1 and identity unchanged.
- **Home band 03.1 "Where to start":** four pathways, Consulting & scoping, Web platforms, Mobile apps, and Integration & automation. Each links to its section. The fixed-scope offers (AI Ops Sprint, Automation Build, MVP Launch) stay linked with their timelines.
- **Capabilities (five practices):**
  - Shareable anchors: `#consulting`, `#web`, `#mobile`, `#integration`, `#ai`.
  - Each has "Best for", proof links to **real** portfolio entries only (Facturra, Débarras Aurea, Fresh Tenancy, Styly, Sabboura case study, Simplify for Kids, Internal ERP under NDA), and a contact link that preselects the intent.
  - No paid audits are offered.
- **Navigation:** Services is grouped "By need" / "Fixed scope" on V2 and React pages. The Automations library moved to the footer.
- **Contact:** seven intents (consulting, web, mobile, integrate, automate, product, other). Old `?goal=` links still work.
- **Structured data:** one schema.org `Service` per pathway, with `provider` set to the Organization. The org `serviceType` is extended.
- **French:** every new string is translated (build reports "untranslated: none"). A native review is still recommended.

### Accessibility, motion, theme (P2)
- **Pause motion:** a footer toggle on every V2 page. It is a real button with `aria-pressed`, keyboard-operable, persists across visits, and stops the sculpture's idle motion and the lab shaders. `prefers-reduced-motion` and `?reduced` are honoured everywhere.
- **Reduced motion:** the page never snaps by itself.
- **Story rail:** inert when hidden.
- **Screen readers:** the product detail is no longer a chatty live region; a click announces the part and its role.
- **Landmarks:** the home footer is a proper contentinfo landmark, and the sculpture sits in a named region.
- **Focus:** keyboard focus inside a fading block shows it immediately.
- **React pages:** they declare `color-scheme` and `theme-color`. The theme toggle reports its state. The OS-preference fallback matches V2 (dark).
- **Narrow screens:** fact labels, section labels and the Capabilities demo no longer overflow at 320 px.

### Measurement (privacy-first, free)
- **On a confirmed lead:** one beacon to `/lead-ok`, carrying form, chosen intent, page and referring host. On a failure: one beacon to `/lead-fail`, carrying reason and status.
- **Privacy:** no cookie, no storage, no identifier, no third party, and nothing the visitor typed.
- **Storage:** nginx writes both to their own log files (see `nginx.prod.conf`).
- **Meta Pixel:** unchanged and still consent-gated (`qa:consent` passes).

## 2. Verification (final build)

### Regression suite: 96/96 passed locally
One worker, one spec at a time, reports in `evidence/test-runs/`.

| Suite | Tests | Result | Covers |
|---|---|---|---|
| smoke | 3 | pass | 200s, single h1, `lang`, canonical, hreflang, description, real 404s, no page errors (EN/FR) |
| nojs | 22 | pass | all V2 pages EN/FR without JS and with the bundle blocked; poster; parts; phone nav; contact; email_off |
| forms | 11 | pass | send once + conversion beacon, timeout, failure beacon, resend guard, focus, `?goal`, validation, markup, false success, FR subject, React LP fallback |
| theme | 5 | pass | React color-scheme/theme-color/toggle state (both themes), V2 theme-color before JS, OS preference parity |
| content | 9 | pass | services named in the first screen (EN/FR, desktop + phone), pathways on home, capabilities sections and intent links, Services menu (V2 + React), JSON-LD Services, contact intents |
| stage | 9 | pass | reload state (3 chapters × 3 reloads), context loss + restore, no-WebGL poster, Product assembly (1440, 1024), light backdrop, slow model |
| a11y | 10 | pass | axe WCAG 2.2 AA on 9 pages × EN/FR × dark/light; landmarks; reduced motion; pause motion; rail focus; live region; focus in fades |
| layout | 27 | pass | hero overlap at 5 sizes; landscape EN/FR at 2 sizes; FR cookie banner at 6 sizes; hint vs card at 3 sizes; overflow at 4 widths × EN/FR on 8 pages; FR facts at 320 |

**Baseline:** the same suite on production `0495bb8` passed 11 tests (`evidence/baseline-test-run.txt`).

**GitHub CI (Linux):** the first pull-request run found one real layout margin (French cookie banner at 1024 px,
fixed in the product) and one timing-sensitive test (fixed in the test). See `TEST_NOTES.md`.

### Static, SEO and accessibility checks
Outputs are in `evidence/checks/`.

| Check | Before | After |
|---|---|---|
| `npm run build` on Windows | failed (python3, cp1252) | passes |
| lint | 4 errors, 14 warnings | 0 errors, 14 warnings (the same pre-existing warnings) |
| tsc | pass | pass |
| check:dist | pass | pass (2282 internal references) |
| qa:static | pass | pass |
| qa:titles | pass | pass (capabilities description intentionally re-baselined, EN + FR) |
| verify:jsonld | pass (184 blocks) | pass (194 blocks: +10 Service blocks, 5 per locale on Capabilities; 0 errors) |
| verify:seo | 38/38 | 38/38 (no URL added or removed; the sitemap only re-dates the 6 entries whose pages changed) |
| qa:status | REVIEW (stale assertion) | pass (redirects, negotiation, 200s, real 404s) |
| qa:axe | REVIEW (stale assertion) | pass (0 critical, 0 serious) |
| qa:consent | pass | pass (no Meta request before consent) |

### Performance
Lighthouse 13, SwiftShader WebGL, one run each, the same runner as the baseline (`evidence/perf/`).

| Page | Before (0495bb8) | After (V2.1) |
|---|---|---|
| `/en/` mobile | 42 · LCP 5.00 s · CLS 0 | 51 · LCP 4.51 s · CLS 0 |
| `/en/` desktop | 61 · LCP 1.19 s · CLS 0.006 | 74 · LCP 0.89 s · CLS 0.006 |
| `/en/contact/` mobile | 99 · LCP 2.07 s | 97 · LCP 2.11 s |
| `/en/contact/` desktop | 99 · LCP 0.74 s | 100 · LCP 0.45 s |
| `/en/capabilities/` mobile | — | 95 · LCP 2.55 s · CLS 0.013 |

Page weight is unchanged at about 940 KB on home. Total blocking time under software WebGL varies by 2× or more between runs, so it is reported, not compared.

### Before and after screenshots
In `evidence/<scene>/before.png` and `after.png`, indexed in `evidence/scenes.json`.

- **Before:** production (`https://innoviaburst.com`, which serves 0495bb8).
- **After:** the V2.1 build.
- **Conditions:** the same script (`scripts/capture-evidence.mjs`), viewports, themes, locale and state. Third-party requests are blocked, and nothing is submitted.

27 scenes:
- **Desktop 1440:** hero EN and FR-light, services band, capabilities, Services menu, contact, footer with Pause motion, hero exit, no-WebGL System, context loss, Product landing, no-JS home and contact.
- **Tablet 768×1024:** hero FR, services band, capabilities, FR cookie banner.
- **Phone 390:** hero, services FR-light, capabilities FR-light, contact FR-light, hero exit, no-JS navigation, capabilities demo FR.
- **Landscape 844×390:** hero, System FR, FR cookie banner.

## 3. Owner actions (no code; nothing here was done for you)
1. **EmailJS dashboard:**
   - Confirm the allowed domains, and that the template uses `{{ }}` (escaped), not `{{{ }}}`.
   - Confirm the recipient is `hello@innoviaburst.com`.
   - Check which email service sends. If it is EmailJS's default sender rather than your Zoho account, SPF (`include:zohomail.com`) does not cover it, and lead notifications can land in spam. Connecting the Zoho SMTP service in EmailJS is free.
2. **DNS:** there is no DMARC record. Adding `_dmarc.innoviaburst.com TXT "v=DMARC1; p=none; rua=mailto:hello@innoviaburst.com"` is free and improves deliverability.
3. **Quota:** the free EmailJS tier allows 200 sends a month, shared with the newsletter. Check `innoviaburst-lead-fail.log` weekly.
4. **nginx on the VPS:** `deploy.sh` does not install nginx config. Copy the two new `location` blocks (`/lead-ok`, `/lead-fail`) from `nginx.prod.conf`, then run `sudo nginx -t && sudo systemctl reload nginx`. Until then the beacons get a harmless 404 and the forms work the same.
5. **Real end-to-end lead test:** no real email was sent. After deploy, with your approval, submit one brief and confirm it arrives.
6. **French copy:** a native read of the new pathway copy is recommended.

## 4. Remaining limitations
- **Rendering coverage:** WebGL was tested on SwiftShader (the "soft" and "low" tiers). The full-GPU "high" tier, iOS Safari and Firefox were not automated. Check by hand on one iPhone and one Android phone.
- **Screen readers:** no NVDA/VoiceOver pass. The screen-reader behaviour is verified structurally (axe, landmarks, live-region counts).
- **Poster swap:** the posters are kept (your decision), so the small framing jump when the 3D takes over (WGL-5) remains. A deterministic poster script needs a GPU machine.
- **Share previews:** pathway URLs are anchors (`/en/capabilities#mobile`), so shared links preview as the Capabilities page. Dedicated pathway pages are a Phase 2 option.
- **Two intakes:** the React offer pages keep their own booking modal alongside `/contact`.
- **Lead tracking:** a lead is counted per confirmed send. Visitors who fall back to email are not counted, and failures are logged.
- **P3 items deferred:**
  - WGL-7: re-anchoring on a breakpoint change mid-scroll.
  - WGL-8: the stage retry does not dispose the first stage, and the reload-once flag is never cleared.
  - A11Y-5: scroll padding under the fixed rail.
  - LAY-8: 44 px footer tap targets (24 px minimum is met).
  - MSG-6: product part toggles reuse the offer style.
  - QA-5: lab script defaults.
  - QA-10: `?debug` exposes QA hooks in production.
- **Home structured data:** home keeps its production Service nodes; the pathway Services are on Capabilities.

## 5. Deployment procedure (when you approve)
1. **Review the preview locally:** run `npm ci && npm ci --prefix labs/v2 && npm run build && node scripts/preview-server.mjs`, then open `http://localhost:5055/en/`.
2. **Back up the live version:** `git push origin 0495bb8:refs/heads/legacy/production-before-v2.1`.
3. **Push the branch:** `git push origin v2.1/phase1-stabilization`. CI runs lint, types, build, static checks and the e2e suite. Branches other than `production` are never deployed.
4. **Open a pull request** `v2.1/phase1-stabilization` → `production` and wait for green CI.
5. **Merge:** the push to `production` runs the tests, then `deploy.sh`. The deploy only runs if the tests pass.
6. **Install the two nginx locations** (owner action 4).
7. **Post-deploy checks:**
   - `/en/`, `/fr/`, `/en/capabilities#mobile` and `/fr/contact?goal=consulting` load (200).
   - A hard reload on `/en/#product` shows the built product.
   - The footer Pause motion control works.
   - With approval, one real brief arrives in the inbox and appears in `innoviaburst-leads.log`.

## 6. Rollback
- **Preferred, with no history rewrite:**
  1. `git revert -m 1 <merge-commit>` on `production`, then push. CI tests and deploys the previous state.
  2. The two nginx locations can stay; they are inert.
- **Emergency:** run `deploy.sh` with `IB_SKIP_V2=1`. This ships the React pages without the V2 layer, as documented in `deploy.sh`. It is a bigger step back than a revert.
- **Backup:** the branch `legacy/production-before-v2.1` (step 2) keeps the exact previous production commit for comparison or redeploy.
