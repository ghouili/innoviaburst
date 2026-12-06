# InnoviaBurst V2 — Development Readiness

## Verdict: **PARTIALLY READY**

The cloud environment can build, render, screenshot and record the full creative-engineering stack today. All four proofs of capability passed. Three things hold it back from READY:

1. **No push access** to `ghouili/innoviaburst` (Claude GitHub App not installed). Work is committed locally on `v2/readiness-lab` and delivered as a git bundle until this is fixed.
2. **No GPU.** WebGL runs on a CPU renderer: correct images, but no real performance numbers and slow final renders.
3. **Final 3D art and brand assets** (sculpture sign-off, display font licence, SVG logo, HDRIs) are not here yet.

## Proof of capability results

All captured automatically with Playwright from a production build of the lab (`labs/v2`). Files in `docs/v2/captures/`.

| Experiment | Result | Evidence |
|---|---|---|
| Real-time interactive 3D metallic sculpture | PASS | `desktop-1-burst.jpg`. 44 parts, PBR chrome + clearcoat, PMREM reflections, pointer tilt |
| Scroll-controlled exploded view | PASS | `desktop-2-exploded-blueprint.jpg`. Parts travel on radial vectors, blueprint edges + grid fade in, scrubbed by GSAP ScrollTrigger + Lenis |
| Dark → light material transition | PASS | `desktop-3a-material-midway.jpg`, `desktop-3b-light.jpg`. Chrome → satin ceramic, cyan → InnoviaBurst blue, CSS theme follows the 3D state |
| Responsive editorial interface | PASS | `desktop-4-editorial.jpg`, `mobile-*.jpg`. No horizontal overflow at 1440 and 390 px |
| Automated screenshot + recording | PASS | 9 screenshots + `scroll-recording.mp4` (22 s, real wheel scrolling) |
| Blender → GLB → optimised web asset | PASS | `blender-cycles-render.jpg`, GLB 122 KB → 35 KB with parts preserved |

Console: no errors after favicon fix. Draw calls 89, 5.6k triangles.

## Issues the proofs exposed (fix in V2 build)

- **Mid-transition contrast.** At 50 % of the material change the background is mid-grey and body copy loses contrast. Snap the copy colour earlier or add a text scrim.
- **Mobile overlap.** On 390 px the sculpture sits behind body copy in Fig. 01–03. Needs a layout-aware camera rig per breakpoint, not a global offset.
- **Draw calls.** 89 calls for 44 parts. Use instancing for shards/plates and merged line geometry in the real build.
- **gltf-transform default merges parts.** Always pass `--join false --flatten false` for anything that explodes.

## What can be developed immediately (here, in the cloud)

- V2 architecture inside the existing Vike + React stack: a lazy-loaded `<BurstStage>` client island, so prerendered HTML, SEO, hreflang and EmailJS forms stay untouched.
- Scroll choreography system (GSAP + Lenis), section components, editorial grid, dark/light tokens, EN/FR copy wiring.
- Procedural 3D (code-driven geometry, blueprint lines, shaders), Blender scripted asset generation, GLB pipeline.
- Fallbacks: no-WebGL, `prefers-reduced-motion`, low-power detection.
- Visual regression via Playwright on every change, plus the repo's existing axe / SEO / JSON-LD scripts.

## What needs additional assets

Final sculpture art direction, material textures, HDRIs, display font licence, SVG logo, case-study visuals, approved V2 copy. See `ASSET_REQUIREMENTS.md`.

## What needs the desktop workstation

- Real-GPU performance profiling (fps, GPU memory, shader cost) and device testing.
- Final Cycles/EEVEE renders, turntables, poster frames, video loops.
- Sculpting and texture baking.
- Anything in Walid's real Chrome (Claude in Chrome must be connected) or local apps.

## To reach READY

1. Install the Claude GitHub App on `ghouili/innoviaburst` so `v2/*` branches can be pushed.
2. Open this chat once in the Claude desktop app with the workstation online (connects the device bridge and Chrome).
3. Approve the sculpture direction from the lab screenshots, and pick the display typeface.

## Proposed V2 integration path

1. `v2/readiness-lab` (this branch): lab + reports. No production files changed.
2. `v2/foundation`: design tokens, dark/light theme, editorial components behind a `/v2` route set to `noindex`.
3. `v2/burst-stage`: 3D island lazy-loaded after LCP, poster image as LCP, GPU tier detection.
4. Preview deploy on a separate subdomain. Production branch untouched until sign-off.
5. Merge to `production` only after Lighthouse, axe, SEO and real-device fps gates pass.
