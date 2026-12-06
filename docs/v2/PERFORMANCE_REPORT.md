# InnoviaBurst V2 — Performance Report (Phase 1)

## Phase 2.4 performance pass (software renderer, same scenes)
| Measure | Before | After |
|---|---|---|
| Draw calls, home Burst chapters (desktop and mobile) | 97 | 19 |
| Draw calls, Product chapter | 161 | 51 |
| Home JS before first paint (main chunk) | 212 KB | 108 KB |
| three.js on home | loaded eagerly | loaded after the page is up |

- The 40 blades are merged into one mesh per material. Each blade's transform is baked into its geometry and its unfold morph, so the unfold is unchanged. One hidden original blade keeps the A.01 callout anchor.
- The Burst stops drawing when it has shrunk away in the Product chapter.
- The 16 flow lines are one mesh (Phase 2.3).
- Triangle counts are unchanged. These are draw-call and loading wins, not simplification.
- Still to do before launch: real-device GPU checks, and a strict CSP for the two inline boot scripts.

## Phase 1.5 figures (software renderer only)
- Burst GLB after meshopt: 480 KB (01 Lamella), 640 KB (02 Ribbon), 455 KB (03 Machined). Parts, morph targets and metadata kept.
- About 95 draw calls on desktop, 135 on mobile with the product scene. About 110k triangles.
- SwiftShader / llvmpipe frame times are 170–450 ms and say nothing about real GPUs. The renderer drops to the low tier when it detects them.
- Poster fallback: WebP 1600 px per theme. The page is readable before the 3D loads.
- Not verified: real-device GPU frame rate, battery and thermal behaviour. These need a device pass before launch.


> **Hardware GPU performance has NOT been verified.** Every number below was measured in the cloud workspace with Chrome 158 rendering WebGL 2 on the CPU (ANGLE → Vulkan → llvmpipe, 2 vCPU Xeon @ 2.1 GHz, no GPU). Frame times here are an upper bound of cost, not a prediction of what a real GPU will do. Real-device testing is listed under next steps.

## 1. Load (production build of `labs/v2`, local preview server, no network throttling)

| Metric | 1440 × 900 | 390 × 844 |
|---|---|---|
| First Contentful Paint | 188 ms (one 1.6 s outlier under CPU contention) | 96–108 ms |
| Largest Contentful Paint | = FCP (headline text, not the canvas) | 96–108 ms |
| Cumulative Layout Shift | 0.0003 | 0 |
| Sculpture ready (model decoded, first frame) | 2.2–3.2 s | 1.5–2.2 s |

LCP is the headline text by design: the canvas is not the LCP element, so 3D load time doesn't affect LCP. These are localhost numbers. 4G timings must be measured on the preview deploy.

## 2. Transfer budget

| Asset | Size | Budget | Status |
|---|---|---|---|
| JS (one chunk: three, GSAP, Lenis, app) | 746 KB raw / **198 KB gzip** | ≤ 250 KB gzip | Within, but not split yet |
| CSS | 17 KB | — | OK |
| Fonts (6 × woff2, Latin) | 102 KB | ≤ 120 KB | OK |
| Sculpture C (meshopt, 14 parts, UVs kept) | 161 KB | ≤ 1.5 MB | OK |
| Sculpture A / B | 275 KB / 74 KB | ≤ 1.5 MB | OK |
| Textures | 0 (brushed map is generated in the browser) | ≤ 2 MB | OK |
| **Total first load** | **≈ 1.03 MB raw** | — | — |

Next: split Three.js into a lazily loaded chunk behind the first paint (target ≤ 60 KB gzip critical JS).

## 3. Rendering cost (software renderer)

| Viewport | Tier | Draw calls | Triangles | Frame p50 | Frame p95 | ≈ fps |
|---|---|---|---|---|---|---|
| 1440 × 900 | high (glass transmission) | 30 | 41,022 | 300 ms | 367 ms | 3.3 |
| 1440 × 900 | low | 16 | 24,352 | 133 ms | 167 ms | 7.5 |
| 390 × 844 | high | 30 | 41,022 | 117 ms | 150 ms | 8.6 |
| 390 × 844 | low | 16 | 24,352 | 50 ms | 67 ms | 20 |

JS heap: 7–11 MB.

The cost here is dominated by per-pixel shading on the CPU (full-screen backdrop shader plus physically based materials). The transmission pass roughly doubles it. The scene itself is light: 14 meshes, 30 draw calls, 41k triangles. A modern integrated GPU handles this load comfortably, but **that is expected, not verified**.

## 4. Built-in safeguards

| Safeguard | Behaviour |
|---|---|
| Quality tiers | `high` (default): glass transmission, DPR ≤ 1.75. `low`: no transmission pass (glass becomes a reflective transparent shell), DPR 1. Low is chosen automatically when the renderer reports SwiftShader / llvmpipe / software, or forced with `?q=low` |
| Frame governor | Every 90 frames, if median frame > 34 ms, DPR steps down by 0.25 (never below 1) |
| No-WebGL fallback | `html.no-webgl`: canvas hidden, sections paint their own surfaces, all content and CTAs work |
| Reduced motion | No intro, no Lenis, no inertia, near-instant damping |
| Tab hidden | `requestAnimationFrame` pauses |

QA screenshots force `?q=high`, so they show the full-quality look.

## 5. Quality checks run (all widths × both themes)

| Check | Result |
|---|---|
| Widths tested | 1440, 1024, 768, 390, 320 |
| Themes | dark and light, all 6 chapters each (60 screenshots) |
| Horizontal overflow | 0 px at every width |
| Console / page errors | 0 app errors. Only Chrome "GPU stall due to ReadPixels" driver notices, caused by the screenshot tool itself |
| Contrast, by token | All text pairs ≥ 4.5:1 (see DESIGN_SYSTEM.md) |
| Contrast, measured on rendered pixels (`qa-contrast.py`, `phase1/contrast-audit.txt`) | **Settled chapters** (5 widths × 2 themes × 6 chapters + variants A/B): 878 text boxes, median **6.27:1**, 10 flagged: 9 are 3.7–4.45:1 (12 px accent numerals beside blueprint lines, the small unit 'h' next to large numerals), 1 is a sampling artefact (ring clipping the next line). **Mid-transition frames** (0.4, 1.6, 2.8, 3.5, 4.6 at 1440/1024/390/320, both themes): 532 boxes, median **6.37:1**, 19 flagged, all inspected: text scrolling under the header, ring artefacts, or near-misses ≥ 4.1:1. Before the overlap veil the same audit found 44 transition failures down to 1.0:1 |
| Keyboard | Stage focusable with visible ring; parts list, aperture slider, nav, toggle all operable; 26 focusable controls, 1 h1, 5 h2 |

## 6. To verify on real hardware (needs the workstation or devices)

1. Desktop GPU (workstation): 60 fps target at 1440 and 2560 on the high tier, GPU memory, transmission cost.
2. Mid-range Android (e.g. Snapdragon 6-series) and an iPhone 12-class: target ≥ 45 fps, else the governor or low tier should engage.
3. Lighthouse mobile on a public preview with 4G throttling: target LCP ≤ 2.5 s, TBT ≤ 200 ms.
4. Thermal behaviour over a 2-minute scroll on phones.
