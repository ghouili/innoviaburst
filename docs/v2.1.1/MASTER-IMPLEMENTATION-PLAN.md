# InnoviaBurst V2.1.1: growth, security and search visibility. Master plan

**Baseline (rechecked 2026-12-10):**
- **Production:** `9a3ea23`, backed up on `legacy/production-before-v2.1` (`0495bb8`).
- **Live:** V2.1. Models are served as `model/gltf-binary`. Lead logs answer 204. No open PRs before this program.
- **Email:** delivery to `contact@` confirmed. T02 is unlinked.

**Rules:** each workstream gets its own branch and PR, is independently testable and reversible, and goes through CI.
Production never depends on an unfinished CRM, analytics or marketing integration.

## Status

Status values: Not started · In progress · Implemented · Tested · Deployed · Verified · Blocked.

| # | Workstream | Status | Evidence / next step |
|---|---|---|---|
| A | Security & email reliability: reCAPTCHA v2 on all 8 enquiry flows, structured payload, attribution, disclosures | **Implemented** (draft PR #3; CI running) | `EMAILJS-INTEGRATION-REPORT.md`. Next: green CI → merge/deploy → verify tokens live → EmailJS enforcement (dashboard) → approved real tests |
| A2 | Dual delivery (contact@ + walid.ghouili@) | **Blocked: owner decision** | Zoho forward **or** T01 BCC, never both (duplicates). See report §3 |
| A3 | T02 direct-call protection | **Blocked: dashboard** | Set T02 To = contact@ and reCAPTCHA on T02 now; acknowledgements stay off until approved |
| B | Brand: A1 Sculpted logo across nav, footer, favicons, manifest, OG, JSON-LD | **Blocked: owner confirmation** | `BRAND-INTEGRATION-REPORT.md`: the symbol was **reconstructed** from the business-card mockup (IoU 0.81), and QC says the A1 board was never provided. Integration is mapped and ready to build on confirmation |
| C | Technical SEO (nginx): real 404s, one URL form (no trailing slash), legacy 301s, /work | **Implemented** (draft PR #4; CI applies it to a real nginx) | `TECHNICAL-SEO-AUDIT.md`. Next: green CI → merge → dry-run diff from the deploy log → apply (auto-restore on smoke-test failure) → live crawl |
| C2 | Crawler policy (robots.txt, Cloudflare bot rules) | **Blocked: owner decision** | Cloudflare blocks PerplexityBot (a search crawler), GPTBot and ClaudeBot; robots.txt says the opposite for GPTBot. Search vs training choice below |
| C3 | CSP on live HTML | Not started | Separate rollout: Report-Only first (the live server sends no CSP today) |
| D | Analytics & attribution | **In progress** | Attribution shipped in A (session-scoped, no personal data, in enquiry emails). Umami needs a server-capacity audit through the pipeline. Spec pending |
| E | CRM integration (HubSpot Free) | Not started (staged) | Waits for the CRM account and `MARKETING-OPERATIONS-HANDOVER.md`, which does not exist yet. Design: n8n-mediated, email stays the fallback |
| F | Search visibility & content (AEO/GEO, keyword map, structured data, credibility fixes) | **In progress** | `COMMERCIAL-CREDIBILITY-AUDIT.md`. Copy fixes need owner decisions (below) |
| G | Search Console, Bing Webmaster, Business Profile | Not started | Needs the owner's accounts (Claude Desktop). Baseline doc to follow |

## Order of work
1. **A** (reCAPTCHA frontend) and **C** (nginx SEO) are independent. Both are P0, and each is deployed and verified separately.
2. **A enforcement** happens only after A is live and tokens are verified. Then dual delivery (A2) and T02 protection (A3), through the dashboard.
3. **B** logo, on the owner's confirmation. Isolated PR. OG images regenerated.
4. **F credibility copy**, on the owner's decisions. One PR, EN + FR.
5. **D** analytics: server audit, then Umami or a lightweight alternative, then event spec. **E** CRM, once accounts exist.
6. **G** search engine accounts and the indexing baseline, then the AEO/GEO content program (V2.2 roadmap).

## Owner decisions needed (consolidated)
1. **Logo:** is the reconstructed A1 vector in `BRAND\V2-FINAL\03-Logo-Exports\SVG` the approved A1? Also accept the image wordmark (it replaces the live text), and choose the OG regeneration method.
2. **Dual delivery:** a Zoho forward `contact@` → `walid.ghouili@` (covers direct email; recommended), or a T01 BCC (forms only). Not both.
3. **Crawlers:** allow PerplexityBot (search) in Cloudflare? Training crawlers (GPTBot, ClaudeBot, Google-Extended, CCBot): allow or disallow? `llms.txt` currently says no training without consent.
4. **Credibility copy:**
   - Tnajem: "Public pilot (18+)"?
   - Facturra: stack and dates; the legal-entity claim on facturra.com.
   - Styly: own product or client?
   - Fresh Tenancy: keep, unlink or remove? It now shows an unrelated page.
   - One project count; one MVP timeline (6–10 weeks on this site, ~4 weeks on walidghouili.com).
   - Founder title: "Founder & Managing Director" (FR: "Fondateur et gérant"?).
5. **New pages:**
   - White-label partners page and its commitments.
   - Booking link: Calendly URL, 15 or 30 minutes.
   - Audit and Fractional CTO offers (no prices unless approved).
6. **Analytics:** Umami self-hosted (if the server allows), and its privacy-page update.

## Not in scope of V2.1.1
- A redesign, or new typography or colour systems.
- Paid tools or advertising.
- Outreach, or publishing campaigns.
- Changes to walidghouili.com, facturra.com, tnajem or styly (recommendations only, in the credibility audit).
