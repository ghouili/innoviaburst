# InnoviaBurst V2 — Progress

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
