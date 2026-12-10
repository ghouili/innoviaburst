# InnoviaBurst V2.1 · final release report

**Status: ready for your release decision. Not merged, not deployed.**

- **Production:** still `0495bb8`, backed up on `legacy/production-before-v2.1`.
- **Pull request:** https://github.com/ghouili/innoviaburst/pull/1, from `v2.1/phase1-stabilization` to `production`.
- **Investigation:** `PHASE1_PLAN.md`
- **Test corrections:** `TEST_NOTES.md`
- **Evidence:** `evidence/`
- **Prepared:** 2026-12-10

## 1. Verdict

**Technically ready to release.**

- The site is stable, conversion-clear, bilingual, accessible and measurable.
- Every automated gate passes: 99/99 regression tests locally, a clean CI run with no retries, links, SEO, structured data, accessibility and consent.

**Ready for the zero-budget organic campaign once three short owner steps are done** (§6):

1. Approve and run the one real delivery test.
2. Confirm the EmailJS sending service, so lead emails are not filtered as spam.
3. Install the two nginx log locations, so you can count leads per channel.

None of these needs code or money.

## 2. What changed

### Stabilization
- **Without JavaScript, or if the bundle fails:**
  - Every V2 page is fully readable.
  - The hero poster is real HTML with its true size.
  - Phones get plain navigation links.
  - Contact offers the email route.
- **Cloudflare email obfuscation:** every `mailto:` on the V2 pages is excluded.
- **Sculpture:**
  - Correct state after a reload.
  - A lost WebGL context is cleaned up and recovered, with the lighting rebuilt.
  - Product is built when its chapter lands.
  - Without WebGL, the poster stays with the hero.
  - Light theme starts light.
  - A slow model never re-hides copy being read.
  - Crossing a breakpoint mid-page lands back on the same chapter.
  - A failed load retries once, cleanly.
- **Overlap:**
  - Landscape phones keep the sculpture clear of the header.
  - System shows its heading, all six parts and the sculpture together.
  - Hero statistics fade before the sculpture.
  - On phones, the sculpture follows the hero.
  - The first-visit hint waits for the cookie card.
- **React cookie banner:** usable in French everywhere; side by side only from 1280 px.

### Commercial clarity (your approved decisions)
- **Hero:**
  - Eyebrow: "Web · Mobile · Integration · AI".
  - Lede: "We design and build web platforms, mobile apps, and the integrations and AI that connect them."
  - H1, sculpture, palette and layout unchanged.
- **Home band 03.1 "Where to start":** Consulting & scoping, Web platforms, Mobile apps, and Integration & automation. The fixed-scope offers (AI Ops Sprint, Automation Build, MVP Launch) keep their timelines and links.
- **Capabilities, five practices:**
  - Shareable anchors: `/en/capabilities#consulting`, `#web`, `#mobile`, `#integration`, `#ai`, and the same under `/fr/`.
  - Proof links to real portfolio entries only.
  - A contact link that preselects the intent.
  - No paid audits are offered.
- **Services menu:** grouped "By need" / "Fixed scope" on every page, V2 and React.
- **Contact:** seven intents; old `?goal=` links still work.
- **Structured data:** one schema.org Service per pathway.
- **French:** every new string translated.

### Lead capture and measurement
- 15 s timeout with email fallback.
- Resend guard after a success; failures can always be retried.
- Stricter validation, focus management, and a French subject for French leads.
- React forms: honeypot and a persistent email fallback.
- **Beacons:** `/lead-ok` (form, intent, page, referring site) and `/lead-fail` (reason, status), written to your own nginx logs. No cookies, no identifiers, no third party, nothing typed.

### Accessibility, motion, theme
- **Pause motion:** footer, keyboard-operable, persisted, stops all ambient motion. OS reduced motion and `?reduced` are honoured, and the page never snaps by itself.
- **Landmarks:** the home footer is a contentinfo landmark and the sculpture sits in a named region.
- **Story rail:** inert when hidden, and focused links scroll clear of it (2.4.12).
- **Live regions:** quiet.
- **Touch targets:** footer links are 44 px.
- **Theme:** React pages follow the theme (color-scheme, theme-color, toggle state).

### Tooling
- The build runs on Windows.
- Sitemap dates come from git history.
- Lint has 0 errors.
- QA scripts fail when they should.
- Lab QA scripts work against the production build.
- Playwright suite and a CI test job that gates the deploy.
- Evidence and link tooling:
  - `scripts/capture-evidence.mjs`
  - `scripts/capture-pages.mjs`
  - `scripts/check-links.mjs`
  - `scripts/test-one.sh`

## 3. Verification

### Regression suite
**99/99 locally on the final build** (one worker, one spec at a time, `evidence/test-runs/`).

**CI:**
- **First run:** found one real layout margin (French cookie banner at 1024 px, fixed in the product) and one timing-sensitive test.
- **Second run:** green, but with 2 retries.
- **Third run (`3a2ae4b`, run 48481602429):** **96 passed, no retries**.
- **Final commit `8311af5` (runs 48486431132 and 48486423613):** both green, 98 passed, 1 flaky (`WGL-7`, passed on retry). Cause: a one-sided wait in the test, not the product; corrected, see `TEST_NOTES.md`. The CI run on the correction commit is the confirmation.

| Suite | Tests | Covers |
|---|---|---|
| smoke | 3 | status codes, one h1, `lang`, canonical, hreflang, description, real 404s, no page errors (EN/FR) |
| nojs | 22 | all V2 pages EN/FR without JS and with the bundle blocked; poster; parts; phone nav; contact; email_off |
| forms | 11 | send once + conversion beacon; timeout; failure beacon; resend guard; focus; intents; validation; markup; no false success; FR subject; React fallback |
| theme | 5 | React color-scheme, theme-color and toggle state; V2 theme-color before JS; OS-preference parity |
| content | 9 | services named in the first screen (EN/FR, desktop + phone); pathways; capabilities sections and intent links; Services menu (V2 + React); JSON-LD; contact intents |
| stage | 9 | reload state; context loss and recovery; no-WebGL poster; Product assembly; light backdrop; slow model |
| a11y | 11 | axe WCAG 2.2 AA (9 pages × EN/FR × dark/light); landmarks; reduced motion; Pause motion (with a control run); rail focus; focus not under the rail; live region; focus in fades |
| layout | 29 | hero overlap at 5 sizes; landscape EN/FR; FR cookie banner at 6 sizes; hint vs card; overflow at 4 widths × EN/FR × 8 pages; FR facts at 320; breakpoint re-anchor; 44 px footer targets |

**Baseline:** the same suite on production `0495bb8` passed 11 of its first 95 tests (`evidence/baseline-test-run.txt`). The 3 P3 tests added at the end were not run against the old build: production exposes the test hooks only behind `?debug`.

### Links, pathways and CTAs
`evidence/checks/links.json`
- **Internal links:** 1,748 across all 45 built pages (EN + FR, V2 + React), with redirects followed: **0 problems**.
- **Anchors:** every `#anchor` exists on its target page.
- **Intent links:** every `?goal=` matches a real contact option. Capabilities carries the consulting, web, mobile, integrate and automate links in both languages.
- **External links (9):** all resolve.
  - facturra.com took **12 s** to answer. It is a "Live" product on your Works page, so check its hosting before sending visitors there.
  - LinkedIn refuses automated checks (405), which is normal.
- **Contact details:** one public address everywhere, `contact@innoviaburst.com` (it replaced `hello@`, not a real mailbox, on 2026-12-10); no conflicting phone numbers.
- **Share previews:** every key page has a share title and a working share image.

### SEO, accessibility, consent
`evidence/checks/`

| Check | Result |
|---|---|
| verify:seo | 38/38. No URL added or removed; only the 6 changed pages are re-dated in the sitemap |
| verify:jsonld | pass: 194 blocks (+10 Service blocks), 0 errors |
| qa:titles | pass (the capabilities description was re-baselined on purpose, EN + FR) |
| check:dist, qa:static, qa:status | pass (redirects, locale negotiation, real 404s, 2,282 internal references) |
| axe (suite + qa:axe + lab a11y script) | 0 violations, 0 critical, 0 serious |
| qa:consent | pass (no Meta request before consent) |
| lint / tsc | 0 errors (14 warnings, the same as production) / pass |

### Reduced motion
These are verified by tests:
- No snapping.
- No intro animation.
- Copy is visible in every chapter.
- The Pause motion control stops all drawing (a control run without the pause draws 45 frames in 3 s) and persists across visits.
- `?reduced` applies on every page.

### Performance
Lighthouse 13, SwiftShader, the same runner as the baseline (`evidence/perf/`).

| Page | Before (0495bb8) | After (V2.1) |
|---|---|---|
| `/en/` mobile | 42 · LCP 5.00 s (one run; 4.33 s without GPU) | 46–55 · LCP 4.51–6.16 s (3 runs: 6.16, 6.16, 4.51) · CLS 0 |
| `/en/` desktop | 61 · LCP 1.19 s | 72–74 · LCP 0.89–1.13 s · CLS 0 |
| `/fr/` mobile | — | 58 · LCP 4.51 s |
| `/en/contact/` mobile | 99 · LCP 2.07 s | 97–98 · LCP 2.1 s |
| `/en/capabilities/` mobile | — | 95 · LCP 2.55 s · CLS 0.012 |
| Live production `/en/` mobile | 30 · LCP 5.95 s | — |

- **Home LCP:** the element is the hero poster on both builds. Its simulated time clusters at 4.5 or 6.2 s from run to run under software rendering, inside the baseline's own range (4.33–5.95 s). Lab data cannot show a real difference here.
- **After deploy:** check field data (Search Console Core Web Vitals) after 28 days.
- **Page weight:** unchanged at about 940 KB.

### P3 completion

| ID | Item | Status |
|---|---|---|
| WGL-7 | Re-anchor on a breakpoint change mid-scroll | Done; tested (test wait corrected after CI) |
| WGL-8 | Clean stage retry; reload-after-deploy can recur without looping | Done (code review; failure injection not automated) |
| WGL-5 | Poster framing jump | Not changed: your decision to keep the posters |
| A11Y-2 | Focus inside a fading block | Done; tested |
| A11Y-4 | Landmarks (footer contentinfo, sculpture region) | Done; tested |
| A11Y-5 | Focus never under the story rail | Done; tested |
| LAY-7 | Narrow-screen spills (FR facts, section labels, capabilities demo) | Done; tested |
| LAY-8 | 44 px footer targets on touch | Done; tested |
| THM-2 to THM-5 | React toggle state, theme-color before JS, OS fallback parity | Done; tested |
| RM-3 | `?reduced` on every page | Done |
| FORM-7 to FORM-10 | Bounds, validation, false success, FR subject, intent links | Done; tested |
| QA-5 | Lab QA scripts against the production build | Done |
| MSG-6 | Product part toggles share the offer style | Kept (identity) |
| QA-10 | `?debug` QA hooks on production | Kept (no data; enables evidence) |

## 4. Visual review

### Before/after
27 scenes, production vs V2.1, the same script and conditions. Each has `before.png`, `after.png` and a side-by-side `compare.jpg` in `evidence/<scene>/`.
- **Desktop:** hero, services band, capabilities, Services menu, contact, footer, hero exit, no-WebGL, context loss, Product landing, no-JS pages.
- **Tablet:** hero FR, services, capabilities, cookie banner FR.
- **Phone:** hero, services FR, capabilities FR, contact FR, hero exit, no-JS nav, capabilities demo FR.
- **Landscape:** hero, System FR, cookie banner FR.

### Every page
19 pages × EN (dark) and FR (light) × desktop 1440, tablet 768 and phone 390, one contact sheet per page in `evidence/pages/<page>.jpg`. Reviewed:
- Header, footer, type, palette and spacing are consistent across V2 and React pages and both themes.
- French layouts hold, longer strings included.
- Nothing overflows (also asserted by the layout tests).
- Home appears only as its first screen; its chapters are covered by the before/after scenes.

### Identity
The Burst sculpture, palette, typography, chapter narrative and layouts are unchanged. Only copy, the services band content, the Services menu grouping, contact options and the footer motion control are new, all built from existing components.

## 5. Controlled real delivery test (needs your approval)
No real email has been sent so far. Prepared and not run: `scripts/lead-delivery-test.mjs`. Without `--confirm` it refuses to send (verified).

**What it does:** sends exactly one brief through the real form and the real EmailJS service. The brief is labelled "V2.1 delivery test", intent "consulting", with a note to ignore it. It then reports the confirmation or error, plus the EmailJS and beacon responses.

**When:** after deploy, against the live site. EmailJS only accepts requests from the domains allowed in its dashboard, so a run from localhost should be refused.

**Command:**
```
node scripts/lead-delivery-test.mjs https://innoviaburst.com <your-reply-to-address> --confirm
```

**Then check:**
- The brief arrives in `contact@innoviaburst.com`, in the inbox and not in spam.
- Reply goes to the address you gave.
- The subject starts "New scope request: V2.1 delivery test".
- One line appears in `/var/log/nginx/innoviaburst-leads.log`.

**Cost:** one send from the 200-per-month free quota.

## 6. Owner actions
1. **Before merging:**
   - Review the preview.
   - Approve or decline the delivery test (§5).
   - In EmailJS: confirm the allowed domains, escaped template fields (`{{ }}`), and the recipient `contact@innoviaburst.com`.
2. **EmailJS sending service:** if it is EmailJS's default sender rather than your Zoho account, SPF (`include:zohomail.com`) does not cover it, and lead emails can be filtered. Connecting Zoho SMTP in EmailJS is free.
3. **After merging:** install the `/lead-ok` and `/lead-fail` locations from `nginx.prod.conf` on the VPS, then `sudo nginx -t && sudo systemctl reload nginx`. `deploy.sh` does not apply nginx config; until then the beacons get a harmless 404.
4. **Optional, free:**
   - DMARC record (`_dmarc` TXT `v=DMARC1; p=none; rua=mailto:contact@innoviaburst.com`).
   - A native read of the new French copy.
   - Check facturra.com's response time.

## 7. Outstanding limitations
- **Browsers and rendering:** Chromium only, on software WebGL. The full-GPU tier, iOS Safari and Firefox were not automated: check once on a real iPhone and Android phone after deploy.
- **Screen readers:** no NVDA/VoiceOver pass; structure is verified (axe, landmarks, live-region counts).
- **Poster swap:** the posters are kept (your decision), so the small framing jump when the 3D takes over remains.
- **Share previews:** pathway links preview as the Capabilities page (shared share image). Dedicated pathway pages, each with its own preview, are a Phase 2 option.
- **Home search title:** keeps its production wording ("AI, product and engineering studio in Tunis") to protect ranking. Updating it to name web and mobile is a small, deliberate SEO change for later.
- **Two intakes:** the React offer pages keep their own booking modal alongside `/contact`.
- **Lead counting:** leads are counted per confirmed send. Visitors who choose email directly are not counted.
- **Accepted as is:**
  - `?debug` exposes QA hooks on production. They hold no data, and they enable before/after evidence.
  - The product part toggles keep the offer styling (identity).

## 8. Deployment (after your approval)
The step-by-step checklists (EmailJS verification, deployment, post-deploy, rollback) are in `RELEASE_CHECKLIST.md`.

1. Confirm CI is green on the pull request.
2. Merge the pull request into `production`. GitHub Actions runs the tests, then `deploy.sh`; the deploy runs only if the tests pass.
3. Install the nginx locations (§6.3).
4. **Post-deploy checks:**
   - `/en/`, `/fr/`, `/en/capabilities#mobile` and `/fr/contact?goal=consulting` return 200.
   - A hard reload on `/en/#product` shows the built product.
   - The footer Pause motion control works.
   - Check one real iPhone and one Android phone.
5. Run the approved delivery test (§5).

## 9. Rollback
- **Preferred:**
  1. `git revert -m 1 <merge commit>` on `production`, then push. CI tests, then deploys the previous state. No history rewrite.
  2. The nginx locations can stay; they are inert.
- **Previous code:** the exact previous production commit is on `legacy/production-before-v2.1`, for comparison or a fresh pull request.
- **Emergency:** run `deploy.sh` with `IB_SKIP_V2=1`. This ships the React pages without the V2 layer; it is a bigger step back than a revert.
