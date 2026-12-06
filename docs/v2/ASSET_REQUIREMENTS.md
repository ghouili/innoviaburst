# InnoviaBurst V2 — Asset Requirements

What the experience needs beyond code. Status: **have / can make here / needs desktop or you**.

## 1. Hero sculpture ("The Burst")

| Asset | Spec | Status |
|---|---|---|
| Final sculpture model | Blender source `.blend`, separate named parts per layer (core, shards, shell plates, rings), real-world scale, clean normals, < 60k tris total | Procedural v0 made here. **Final art direction needs your sign-off**, sculpting/detailing best on desktop |
| Exploded-view rig | Each part's explode vector + distance stored as custom props, exported to glTF extras | Can make here |
| Web GLB | meshopt compressed, **parts not joined** (`--join false --flatten false`), < 1.5 MB | Pipeline tested here |
| Material maps | Brushed-metal anisotropy / roughness / normal, 2K max, KTX2 (Basis) | Need texture authoring (desktop Substance/Blender bake) or Adobe/Firefly |
| Environment map | 1 studio HDRI (dark) + 1 soft daylight HDRI, ≤ 1K for web | Need licensed HDRIs (Poly Haven CC0 is fine) |
| Poster/fallback stills | Hero render per state (dark, blueprint, light), 2560 px, AVIF + JPG | CPU Cycles OK for drafts. **Final renders: desktop GPU** |
| Reduced-motion / no-WebGL fallback | Static render + short MP4 loop | Can make once model is final |

## 2. "Living Blueprint" layer

| Asset | Spec | Status |
|---|---|---|
| Blueprint line set | Edge lines + dimension callouts + labels per part | Can make in code here |
| Annotation copy | 4–6 callouts per figure, EN + FR | **Needs you** (approve wording) |
| Grid / paper texture | Subtle tile, 512 px | Can make here |

## 3. Brand and editorial

| Asset | Spec | Status |
|---|---|---|
| Logo | SVG master (current repo only has PNG `logo.png`) | **Needs you**: vector logo file |
| Display typeface | Licensed web font for the editorial serif (lab uses system serif placeholder) | **Needs decision + licence** (Adobe Fonts via Adobe connector, or a foundry licence) |
| Body / mono fonts | Inter (have, self-hosted) + a mono (JetBrains Mono, OFL) | Have / free |
| Colour tokens | Dark + light themes derived from current primary `210 77% 35%` and accent `192 85% 50%` | Draft in lab. Formalise in Design System |
| Case-study media | 1 hero image + 3–5 screens per project, 2560 px | **Needs you** (client-approved visuals only; Guid'Up excluded) |
| Team / studio photography | Optional | **Needs you** |
| Copy | All V2 sections EN + FR, reuse production i18n where possible | Production copy reusable. New narrative copy needs approval |

## 4. Motion and sound (optional)

| Asset | Status |
|---|---|
| Short brand loop video (10–15 s) for social / OG video | Desktop video stack, or Higgsfield after buying credits |
| UI sound (opt-in) | Not recommended for v1 |

## 5. Performance budgets to hold

- First load JS for home ≤ 250 KB gzip before the 3D chunk. 3D chunk lazy-loaded after first paint.
- GLB ≤ 1.5 MB, textures ≤ 2 MB total, KTX2.
- LCP ≤ 2.5 s on 4G mid-range Android with the poster image as LCP element, not the canvas.
- 60 fps on desktop GPU, ≥ 45 fps on mid-range phone, else drop to static fallback.
