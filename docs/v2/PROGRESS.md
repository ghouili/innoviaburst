# InnoviaBurst V2 — Progress

## Phase 2.4: Lighter home, clean handoff · 6 Dec 2026
- Home draw calls cut by about 80%, and three.js now loads after first paint. See PERFORMANCE_REPORT.
- The System copy now fades before the Product builds, and the product labels wait until it has gone.

## Phase 2.2: Agent critique and the Living Blueprint · 6 Dec 2026
The home Product chapter is rebuilt to match reference 10. It is interactive and explodes on scroll. Three critics reviewed the site, and the agreed fixes are applied. Details are in `phase2/CRITIQUE.md`.

## Phase 2: Inner pages · 6 Dec 2026
Lamella and the hero were approved. Work, the Sabboura case study, Capabilities, Lab, About and Contact are built, with a shared header, footer and mobile menu. Details, checks and copy to confirm are in `phase2/PAGES.md`.

## Phase 1.5: Art direction aligned to the approved boards · 6 Dec 2026

Scope agreed with Walid: homepage hero plus the Spark, System, Product and Impact states only. Work stops here for visual approval before any other page is built. Nothing merged, nothing deployed, production files untouched.

### Inputs
- The ChatGPT conversation and its eight approved boards, saved as `docs/v2/references/01–08`. Folder access to Downloads was refused, so the boards were cropped from browser screenshots at about 800 px wide. Fine detail on them is approximate.
- A measured 3D reference sheet generated in Walid's ChatGPT (`references/09*`): torus 4:1, 40 blades, 35° twist, six exploded parts.

### What changed
| Area | Result |
|---|---|
| Sculpture | New toroidal twisted-blade Burst, modelled in Blender 5.2 from the sheet. Blades carry a morph target so the torus physically unfolds into the fan. Hub parts: split band, perforated band, slotted ring, core, optical glass, energy channel. Three variants: 01 Lamella (recommended), 02 Ribbon, 03 Machined |
| Hero | "Ideas into impact." restored at display scale, sharp rectangular buttons, 12-column hairline grid, authentic innoviaBURST wordmark with the redrawn asterisk. The open Burst sits on the right like board 01 |
| Spark | Assembled torus head-on with the vermilion core and orbit |
| System | Vertical exploded stack with A.01–A.06 callouts in the free column, parts list beside it |
| Product | New Living Blueprint scene: ceramic base, glass floors, titanium frame, two UI panels, vermilion data flows, blueprint edges and annotations |
| Impact / footer | Assembled Burst, three-quarter view, beside the large headline |
| Theme | Whole page follows the saved or system theme. Light and dark verified |
| Mobile | Each chapter reserves its own sculpture band. The hero puts the Burst between the lede and the buttons |
| Fallback | Static Blender poster per theme (`public/posters`) shown until WebGL is ready or when it is unavailable. Reduced motion kept |

### Verification
- Widths 1440 and 390, both themes, all six chapters: `phase1.5/screens/`. No page errors, no horizontal overflow. Console shows only SwiftShader readback warnings.
- Pixel contrast audit at 390: 78 text boxes, median 6.42:1. Two flags, both the decorative vermilion full stop of the Product heading sitting near the 3D scene.
- Side-by-side with the references: `phase1.5/compare/`.
- Motion: `phase1.5/motion/` (intro, desktop journey, mobile journey), frame-stepped on a software renderer. It shows the authored choreography, not a measured frame rate. Real-device GPU performance has not been verified.

### Known gaps for review
- The System stack is cropped on mobile: the band shows the fan and the first rings, the full tower only on desktop.
- The Product scene bleeds past the right edge at 390.
- A.05 Engineering core has no on-object callout because the core sits inside the stack. It stays in the parts list.
- Tablet widths (1024, 768) and 320 were not rechecked after the Phase 1.5 changes.

### Approval checkpoint
Please choose a sculpture variant and approve or correct the hero and the four states. The remaining pages (Work, Services, Lab, About, Contact) start only after that.


## Phase 1: Creative Foundation · 6 Dec 2026

Branch: `v2/phase1-foundation` (from `v2/readiness-lab`, from `production`). Not pushed: GitHub write access is still missing, so the branch is delivered as a git bundle. Production files untouched.

### Objectives

| # | Objective | Status | Evidence |
|---|---|---|---|
| 1 | Isolated V2 foundation, production unchanged | **Done** | All work in `labs/v2/` + `docs/v2/`. Own package.json, outside `src/`, `pages/`, TS and ESLint scope. `noindex` on the prototype |
| 2 | Reusable dark/light design system | **Done** | `labs/v2/src/tokens.css`, DESIGN_SYSTEM.md. Surface-based tokens, all text pairs ≥ 4.5:1 |
| 3 | Premium signature sculpture | **Done (provisional art)** | Three original variants modelled in Blender, rendered in Cycles, compared. C recommended. See below |
| 4 | Spark → System → Product → Impact scroll story | **Done** | Six keyframed chapters with holds, MOTION_SPEC.md |
| 5 | Cinematic hero | **Done** | 3 s ignition + assembly + masked headline, `motion/intro-desktop-dark.mp4` |
| 6 | Mouse, touch and keyboard interactions | **Done** | Pointer tilt, drag with inertia (touch-safe), part pick/pin, parts list, aperture slider, stage keys (← → ↑ ↓ Space). `states/` |
| 7 | Contrast-preserving theme transition | **Done** | Hard-edged surfaces painted from DOM rects, circular View-Transition reveal, header adopts the surface under it, overlap veil. Verified on rendered pixels (`qa-contrast.py`) |
| 8 | Separate mobile compositions | **Done** | Layout-aware camera rig: each mobile chapter reserves a stage band and sizes the object to it. Own tables for 1024 and 768 |

### Sculpture research

Three archetypes, all original, every component a separate named object with explode / pivot metadata (glTF extras):

| Variant | Idea | Parts | Web GLB | Verdict |
|---|---|---|---|---|
| **C · Aperture** | Lens-like disc: ivory ceramic back, graphite housing, 9 brushed-titanium iris blades, optical lens, vermilion index ring, spark | 14 | 161 KB | **Recommended signature.** Reads as a premium industrial object. The iris is the story: closed spark, open product, burst impact |
| B · Burst Deck | Pivoting deck of 9 machined leaves (titanium, graphite, ceramic, one vermilion), fans open around a pin | 14 | 74 KB | Strongest brand graphic, good for secondary pages and social. Hero framing still oversized |
| A · Core Cell | Machined stack: plinth, collar, vermilion band, fluted titanium body (36 slats), bezel, glass dome holding the spark | 46 | 275 KB | Clearest exploded assembly drawing, but assembled it reads like an appliance |

Process:

1. First pass rendered.
2. Self-critique: C was facing backwards, B read as a stick, A was squat.
3. Fixed and re-rendered.
4. Final Cycles renders: 3 variants × (dark, light, exploded), 48 spp, 1000 px.
5. All three load in the live site via `?variant=A|B|C`.

**About "compare against the approved design boards":** no design boards were in this workspace or found in your past chats. The comparison was made against the approved palette, materials and direction in your brief. Please share the boards if they exist and I'll re-score against them.

### Iterations and fixes during Phase 1

| Found by inspecting renders | Fix |
|---|---|
| Glass on ivory refracted the wrong background | Backdrop moved into the WebGL scene (surfaces painted from DOM rects) |
| Theme blend would pass through mid-grey | Hard surface edges + circular View-Transition reveal |
| Callout labels invisible in light theme | Annotation layer takes the System surface tokens |
| FIG caption collided with heading | Moved under the object, hidden below 1024 |
| 57 px horizontal overflow | `overflow-x: clip` on root, scrims contained |
| 1024: object crowding headline | Own `l` composition table |
| 768: object over the System heading, clustered markers | Retuned table, floating labels replaced by list-driven ring marker |
| 390: object squeezed under the text scrim | Layout-aware mobile rig with measured stage band |
| 320 × 568: copy taller than viewport, sticky overflow into next chapter | Reserved stage band, non-sticky System on mobile, opaque header backplate |
| Aperture semantics inverted (0% looked open) | Iris now rests open and closes by its angle, so Spark seals the spark inside |
| Recording drift (GSAP kept playing between stepped frames) | Timeline paused while frame-stepping |
| Preload always fetched variant C | Preload injected for the requested variant |
| Pixel contrast audit: object passing behind copy mid-transition (down to 1.0:1) | **Overlap veil**: any copy block the object overlaps gets a solid surface pane behind it. Plus per-segment travel windows so the object waits for outgoing copy |
| Mobile canvas stretched (`100lvh` taller than the drawing buffer), so surface edges drifted off section boundaries | Canvas sized in px by the renderer |
| Impact and footer copy had no scrim | Wrapped as `.copy` |
| Full-width copy blocks made the veil cover the object (hero object vanished, Impact washed out) | Copy hugs its content (`.copy.fit`); full-width strips (impact grid, footer bar) are separate flat veil targets |
| Backdrop surfaces computed from a scroll variable | Read from each section's live `getBoundingClientRect()` every frame |
| Mobile: 56 px strip at the bottom never drawn by the canvas | Root cause isolated by bisection: Chrome's occlusion culling around the fully opaque fixed header. Backplate set to 98% opacity; canvas box at `100lvh` with a ResizeObserver-sized buffer (no stretch, no toolbar gap) |

### Asset status

| Asset | Status |
|---|---|
| `labs/v2/public/models/sculpture-{A,B,C}.web.glb` | **Provisional.** Production-grade pipeline (meshopt, parts and UVs kept, extras intact); art direction not final |
| `labs/v2/blender/sculpt.py` | Source of truth: regenerates all variants, renders and exports |
| HDRIs (Poly Haven, CC0) | Used for Cycles renders only. The site uses a generated studio environment (no download) |
| Fonts | Space Grotesk, Inter, IBM Plex Mono via @fontsource (OFL), self-hosted |
| Copy | EN only. Facts reused from the production site (48h scope, ~10 days, GDPR / AI Act, EU residency). Needs your approval and FR |

### Known issues and limits

1. **GPU performance not verified.** Software renderer only (see PERFORMANCE_REPORT.md).
2. Iris blade tips poke past the housing rim when fully closed. Fix in the Blender blade outline.
3. Light-theme Cycles renders are underexposed (the ivory backdrop reads grey).
4. Variant B hero framing too large. A and B keyframes are generic, tuned only for C.
5. Three.js is not code-split yet (198 KB gzip single chunk).
6. French copy and i18n wiring not started (production has EN/FR).
7. Theme-toggle video is real-time on a software renderer, so it is choppy. The reveal itself is a CSS animation and will be smooth on real devices.

### Next (Phase 2 proposal)

1. Your review of variant C and the screenshots, and the design boards if they exist.
2. Final sculpture pass in Blender on the workstation: blade outline, micro-details (knurling, engraving), baked AO, GPU renders.
3. Real-GPU and device profiling, then tune the governor thresholds.
4. Code-split the 3D chunk, add the poster-image fallback, wire EN/FR from production i18n.
5. Move from `labs/v2` into the Vike app as a lazy `<BurstStage>` island behind a `/v2` noindex route, then a preview deploy.

### How to run

```bash
cd labs/v2 && npm install && npm run dev                 # ?variant=A|B|C  ?q=low|high  ?reduced
npm run build && npx vite preview --port 4175
CHROME=/path/to/chrome node qa.mjs                       # 5 widths × 2 themes × 6 chapters
CHROME=... node states.mjs ; CHROME=... node perf.mjs ; CHROME=... node record.mjs
blender -b --factory-startup -P blender/sculpt.py -- C dark ./out <hdri>   # modes: dark | light | exploded | export
```
