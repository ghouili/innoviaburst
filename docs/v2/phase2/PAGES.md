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

## Not done
- The intake does not submit to a backend. Production uses EmailJS, which can be wired in when the page moves into the real site, with keys kept out of the repo.
- The About board uses a photograph. A studio render stands in until a real photo is chosen.
- No French version yet.
