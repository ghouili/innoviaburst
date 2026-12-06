# InnoviaBurst V2 — Design System

## Phase 1.5 changes
- Corners are square: `--r-1` and `--r-2` are 0. Buttons are sharp rectangles: primary is a vermilion fill with graphite text, secondary is an underlined link.
- New display size `--fs-xl: clamp(3.4rem, 1.2rem + 8.6vw, 10.5rem)`. Space Grotesk 700, tracking −0.045 to −0.055em.
- Semantic tokens now switch for the whole page with `:root[data-theme]`, plus `.tone-dark` and `.tone-light` for local surfaces.
- 12-column hairline grid on the body, 72 px header, numbered chapter rail with a progress bar.
- Logo: innovia + bold BURST with a six-ray tapered asterisk, redrawn as SVG (`public/brand/burst-symbol.svg`).
- Materials on the sculpture: brushed titanium, graphite metal, ivory ceramic, optical glass, vermilion energy. No cyan or blue.


Direction: **The Burst × The Living Blueprint**. Source of truth: `labs/v2/src/tokens.css`.

## 1. Principle

Every element sits on a **surface** (`data-surface="base"` or `"inverse"`). The global theme (`html[data-theme="dark|light"]`) decides what base means; inverse is always the opposite. Semantic tokens resolve per surface, so any component placed on any surface in either theme gets correct contrast without extra code.

| Theme | `base` surface | `inverse` surface |
|---|---|---|
| dark (default) | Graphite | Ivory |
| light | Ivory | Graphite |

The homepage narrative uses this: Spark and System are `base`, Product and Impact are `inverse`, footer returns to `base`. Switching theme flips the whole story without changing markup.

## 2. Colour

### Primitives (approved)

| Token | Hex | Use |
|---|---|---|
| `--c-graphite` | `#101114` | Dark surface, ink on light |
| `--c-ivory` | `#F3F1EB` | Light surface, ink on dark |
| `--c-vermilion` | `#FF5C35` | Accent: fills, marks, the spark |
| `--c-titanium` | `#92979D` | Muted text on graphite, metal |

### Derived (needed to keep the approved palette accessible)

| Token | Hex | Why |
|---|---|---|
| `--c-vermilion-deep` | `#C23A17` | Vermilion fails as text on ivory (2.72:1). Deep passes (4.75:1) |
| `--c-titanium-ink` | `#5D6268` | Titanium fails as text on ivory (2.61:1). Ink passes (5.45:1) |
| `--c-graphite-2` / `--c-ivory-2` | `#1A1B1F` / `#E9E6DD` | Raised surfaces |
| `--c-graphite-3` / `--c-ivory-3` | `#2A2C31` / `#D9D6CD` | Decorative hairlines only |

No cyan or blue anywhere in V2 (removed from the lab).

### Semantic tokens and measured contrast (WCAG 2.x)

| Token | On graphite | On ivory |
|---|---|---|
| `--ink` | ivory **16.72:1** | graphite **16.72:1** |
| `--ink-muted` | titanium **6.42:1** | titanium-ink **5.45:1** |
| `--accent-text` | vermilion **6.14:1** | vermilion-deep **4.75:1** |
| `--on-accent` (text on vermilion button) | graphite **6.14:1** | graphite **6.14:1** |
| `--line-strong` (UI boundaries) | titanium 6.42:1 | titanium-ink 5.45:1 |
| `--line` | decorative 1.35:1 | decorative 1.29:1 |

Rule: vermilion `#FF5C35` is never used for text on ivory. Buttons are always vermilion fill + graphite label in both themes.

## 3. Typography

| Role | Family | Weight | Size (320 → 1440, fluid) |
|---|---|---|---|
| Mega (footer) | Space Grotesk | 500 | 3.1rem → 9.75rem |
| H1 | Space Grotesk | 500 | 2.5rem → 7rem, line-height 0.92, tracking −0.035em |
| H2 | Space Grotesk | 500 | 2rem → 4.75rem, line-height 1.08 |
| H3 / list titles | Space Grotesk | 500 | 1.25rem → 1.875rem |
| Lede | Inter | 400 | 1.0625rem → 1.375rem, 34ch max |
| Body | Inter | 400–500 | 1rem / 1.55 |
| Labels, kickers, data | IBM Plex Mono | 400–500 | 0.75rem, uppercase, tracking 0.14em |

Self-hosted via `@fontsource` (OFL), Latin subsets only: 6 woff2 files, ~104 KB total.

## 4. Space, grid, shape

- 4 px base scale `--s-1` (4) → `--s-10` (144).
- Desktop 12-column grid, gutter `clamp(20px, 4.2vw, 64px)`, max width 1440.
- Radii: pills for buttons and chips (`--r-pill`), 2–6 px for small UI. The sculpture carries the curves; the interface stays flat and precise.

## 5. Breakpoints and composition

| Name | Range | Composition |
|---|---|---|
| `d` | ≥ 1280 | Copy in 5 columns, object opposite, floating blueprint callouts with leaders |
| `l` | 1024–1279 | Same layout, object pulled back and narrowed (own composition table) |
| `t` | 768–1023 | Copy 8 columns; object top corner. Parts list replaces floating callouts |
| `m` | < 768 | **Separate composition.** Each chapter opens with a reserved stage band (40svh, 200–380 px). The object is sized at runtime to fill that band. Copy is docked below and slides over the object behind a feathered scrim |

Mobile is not a shrunk desktop. The camera rig measures each chapter's copy and gives the object the free band (`stage.dynComp`).

## 6. Components

| Component | Notes |
|---|---|
| Header | Fixed. Takes the surface of the section under it, so its text never sits on the wrong tone. Backplate 98% opaque after scroll (fully opaque triggered a Chrome occlusion-culling bug over the canvas) |
| Theme toggle | `button[aria-pressed]`, circular View-Transition reveal from the toggle |
| Button: accent / ghost | 48 px min height (40 px small), pill, scale 0.98 on press |
| Kicker | Mono, chapter number in accent-text |
| Facts / impact grid | Display numerals plus muted caption. Only facts already on the production site are used |
| Parts list (System) | Buttons with `aria-pressed`. Hover/focus highlights the 3D part, click pins it |
| Blueprint callout | Desktop only, decorative mirror of the parts list (`aria-hidden`), leader lines in SVG |
| Range control (Aperture) | Native `input[type=range]` with output, fully keyboard operable |
| Copy scrim | Feathered radial (desktop) or vertical (mobile) surface gradient behind copy |
| Overlap veil | Solid surface pane behind any copy block the object currently overlaps (`.copy.veil`). `.copy.fit` hugs content, `.copy.flat` for full-width strips |

## 7. Materials (3D)

| Material | Web (Three.js `MeshPhysicalMaterial`) | Blender (Principled) |
|---|---|---|
| Brushed titanium | metal 1, rough 0.34 × brushed map, anisotropy 0.8 | metal 1, rough 0.30, anisotropic 0.65 |
| Graphite metal | `#2B2D32`, metal 1, rough 0.42, clearcoat 0.35 | `#26282D`, metal 1, rough 0.38 |
| Ivory ceramic | `#F3F1EB`, rough 0.42, clearcoat 0.85 | rough 0.34, coat 0.7 |
| Optical glass | transmission 1, IOR 1.47, thickness 0.35 (high tier) | transmission 1, IOR 1.47 |
| Vermilion anodised | `#FF5C35`, clearcoat 1 | coat 0.8 |
| Spark | unlit vermilion + glow sprite + point light | emission 18 |

Lighting: a studio of emissive softboxes (key, two strips, top, front fill, warm vermilion floor bounce) baked to a PMREM environment, AgX tone mapping to match Blender.
