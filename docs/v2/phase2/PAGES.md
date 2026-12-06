# Phase 2: Inner pages · 6 Dec 2026

Approved by Walid: sculpture 01 Lamella and the Phase 1.5 hero. This phase builds the remaining pages from boards 03, 04, 06 and 08. Nothing is merged or deployed.

## Pages
| URL | Board | What it holds |
|---|---|---|
| `/work/` | 04 | "Work that works." Exploded Burst render, project tabs, and three projects with HTML product screens: Sabboura, Facturra, Zorro Services |
| `/work/sabboura/` | 04 | "Learning, brought to life." Challenge, experience and engineering columns, lesson tiles, practice screen, next project |
| `/capabilities/` | 08, 03 | "Intelligence, in motion." System render with three callouts. AI Ops Sprint, Automation Build and MVP Launch, with copy and timelines taken from the production site and prices still hidden. "Less repetition. More progress." illustrative simulation |
| `/lab/` | 08, 03 | "The Lab." Three live experiments: Kinetic Form (real-time three.js ribbon with twist, width and motion controls, drag and arrow keys), Automation Playground (pick, run, simulated) and Material Study (perforated titanium in a raw WebGL shader, light follows the pointer) |
| `/about/` | 06 | "Built by curious minds." Two pillars, how we work in four steps, founder line linking to walidghouili.com |
| `/contact/` | 06, 03 | "What shall we build?" Four-step intake: goal, idea, timing, contact. Validation, review, and a pre-filled email to hello@innoviaburst.com. The goal can be preselected from the Capabilities offers |

## Shared
- Head, header and footer come from `labs/v2/partials` and are injected at build time, so every page ships complete HTML. The current page is marked with `aria-current`.
- Navigation is now Work, Capabilities, Lab, About, Contact on every page, the home page included. The home buttons go to `/contact/` and `/work/`.
- Mobile menu: a full-screen sheet that closes on Escape and returns focus to the button. It was missing on the home page before this phase.
- Theme follows the saved choice on every page, with the same circular reveal. Still renders swap per theme.
- Reveal on scroll, switched off under reduced motion.

## Verification
- Six pages × 1440 and 390 × dark and light: no horizontal overflow and no console errors (`phase2/screens/`).
- Functional test passed:
  - the mobile menu opens, and closes on Escape
  - the intake preselects from `?goal=`, blocks missing timing and an invalid email, and builds the review and the mailto
  - the Capabilities demo and the Lab playground run
  - the Kinetic Form rebuilds on input
- Home page regression check: clean.
- Side by side with the boards: `phase2/compare/`.

## Copy to confirm before launch
- Zorro Services: the board names it a corporate website. Its line and the energy sector screen are placeholders until the real project details are confirmed.
- Sabboura: describes the product as a learning product that explains, draws and animates. The board's "for schools" claim was left out.
- The founder line says "Building InnoviaBurst since 2023". No team size or years-of-experience claims were added.
- The product screens are design illustrations with sample data, and the case study says so.

## Phase 2.1 additions
- **Accessibility.** axe-core (WCAG 2.1 A and AA) runs on all 14 pages, EN and FR, at 1440 and 390, dark and light. It now reports zero violations. Fixed along the way:
  - the parts-list buttons on home, whose spoken names did not match their visible text
  - four small contrast misses on Work and Sabboura
  - the language link's accessible name

  Script: `labs/v2/a11y.mjs`.
- **Contact form transport.** A port of production's `submitLead` with the same EmailJS template contract (`subject`, `from_name`, `reply_to`, `lead_type`, `message`). Keys are read only from `labs/v2/.env.local`, which is gitignored, with `.env.example` as the template. No key is committed or built in.
  - Without keys, the form opens a pre-filled email.
  - With keys, it sends and shows a thank-you state.
  - A failed send says so and offers the email route with the same answers.
  - Tested against a mocked EmailJS endpoint for both 200 and 500.
- **French.** Every page exists under `/fr/` (14 pages in total).
  - The French copy lives in `labs/v2/i18n/fr.json`, and strings set by JavaScript in `src/i18n.js`.
  - `i18n/build_fr.py` generates the French pages from the English sources on every build and reports any string left untranslated. It currently reports none.
  - Every page has an EN/FR switch and `hreflang` alternates, and uses French typography with a space before ? and :.
  - French display titles are one step smaller so they never touch the visuals.
- **Motion.** The cinematic clip was re-recorded with the approved hero.

## Not done
- EmailJS needs its keys added to `.env.local` and the lab domain added to the EmailJS Domains allowlist before real sends.
- The About board uses a photograph. A studio render stands in until a real photo is chosen.
- No Arabic version yet. Right-to-left needs its own layout pass.
