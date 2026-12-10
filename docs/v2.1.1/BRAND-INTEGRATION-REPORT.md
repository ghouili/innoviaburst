# InnoviaBurst V2.1.1: Brand integration report (A1 Sculpted)

Date: 10 December 2026. Scope: read-only audit. No file in the repo or in the brand folder was changed. No browser was launched.

- Brand package: `D:\InnoviaBurst\BRAND\V2-FINAL\`
- Website repo: `D:\InnoviaBurst\DEV\final version\v2.1\` (HEAD `9a3ea23`)
- Tools used: `pdftotext` (mingw64), node one-liners, `sharp` 0.34.5 from the repo's `node_modules`, and a small path sampler that parses the SVG `d` data. The scratch scripts live outside the repo.

---

## 1. Status: final and approved?

**Verdict: the vector exports are production-quality and internally consistent. They match the approved A1 identity. One documented open item could change the geometry.**

What the brand package itself says:

| Source | What it says |
|---|---|
| `07-Quality-Control/QUALITY-CONTROL.md` §1, §9.1 | "**The A1 Logo Refinement Board was not provided.** The A1 symbol was rebuilt from the mockup." The fit reached IoU 0.81 against the card mockup. "Send it and I will overlay it on the vector and correct any difference." **This is the only open item that could change the logo geometry.** |
| QC §9.2 | The wordmark font is Montserrat Bold, used because Inter, Inter Tight, Manrope, Space Grotesk and Helvetica Neue are not installed. This is offered as a decision for Walid. The guidelines PDF (page 8) already states Montserrat as the brand typeface. |
| QC §9.3, §5, print specs | Printer confirmations are pending: ICC profile, ink limit, emboss detail, and the die-to-trim distance ("provisional"). **Print only. They do not affect the web.** |
| `logs/build_qc.log` | `testsheet ERROR line 37: ... ('PARM')`. The test-sheet build logged an Illustrator error. The test-sheet files exist, and `verify.log` re-opened the sheet (105 blades, 0 non-conforming). This is QC tooling only. |
| Guidelines PDF (`pdftotext`, 11 pages) | No "draft", "pending" or "TBD" anywhere. It defines the geometry (7 blades, 51.4286°, aperture Ø 0.355 D, blade 1 upper right in vermilion), the clear space X = D/4, the digital minimums (master symbol 24 px, optical variant 16 to 24 px "only for favicons and tiny UI icons", horizontal logo 120 px wide) and the palette. The footer reads "Brand Guidelines V2, December 2026". |

`grep -i "draft|pending|todo|tbd|provisional|placeholder"` on `QUALITY-CONTROL.md` matched only the emboss-die line.

Artboard 11 (Wordmark editable text) was deliberately not exported. Every logo uses the outlined wordmark (artboard 12).

**Recommendation:** treat the SVGs as final for the web, on the owner's explicit sign-off that the reconstructed A1 vector is the approved A1. If the A1 board later produces a corrected vector, the integration below only needs the new path data. It is a single source swap.

---

## 2. SVG audit (`03-Logo-Exports/SVG/`)

All 12 files have the same properties:
- No `<text>`, `<image>`, `<style>`, `class`, `font-family`, base64, gradients or opacity.
- Presentation-attribute fills only.
- `viewBox` only, with no `width` or `height`.
- The clear space is included in the viewBox.

| File | Bytes | viewBox | Fills (count) | Blades: per fill | Notes |
|---|---|---|---|---|---|
| 01-Horizontal-Primary | 6674 | 0 0 1001.839 301.925 | #ff5733 ×1, #111214 ×18 | 7: 1 vermilion + 6 graphite | 12 wordmark paths |
| 02-Horizontal-Reversed | 6675 | same | #ff5733 ×1, #f4f2ed ×18 | 7: 1 + 6 ivory | same geometry as 01 (identical `d` hash) |
| 03-Vertical-Primary | 6486 | 0 0 522.133 394.474 | #ff5733, #111214 | 7: 1 + 6 | |
| 04-Vertical-Reversed | 6487 | same | #ff5733, #f4f2ed | 7: 1 + 6 | |
| 05-Symbol-Primary | 1242 | 0 0 587.518 592.446 | #ff5733 ×1, #111214 ×6 | 7: 1 + 6 | |
| 06-Symbol-Reversed | 1243 | same | #ff5733 ×1, #f4f2ed ×6 | 7: 1 + 6 | same geometry as 05 |
| 07-Mono-Black | 6381 | same as 01 | **no fill attributes** (SVG default = #000000) | 7 | renders pure black, not #111214. Useful: it inherits CSS `fill`. |
| 08-Mono-White | 6609 | same as 01 | #fff ×19 | 7 (all white) | |
| 09-App-Icon | 1368 | 0 0 512 512 | #111214 rect, #ff5733 ×1, #f4f2ed ×6 | 7: 1 + 6 | uses the **small-size variant** geometry (`IB-Symbol-Small`, aperture 0.312 D) on a full-bleed graphite square |
| 10-Construction-Grid-Clear-Space | 89272 | 0 0 906.27 1061.69 | #111214 ×203 (blades + outlined labels), #ff5733; strokes #a5a9ae / #ff5733 | 7: 1 + 6 | 4 empty `<g>` (harmless). Documentation only, not for the site. |
| 12-Wordmark-Outlined | 5325 | 0 0 994.277 233.571 | #111214 ×12 | n/a | |
| 13-Symbol-Small-Size-Variant | 1274 | 0 0 587.683 593.468 | #ff5733 ×1, #111214 ×6 | 7: 1 + 6 | only a graphite version is supplied; there is no ivory small variant |

**Colours:** only #111214, #FF5733, #F4F2ED, #FFFFFF and #A5A9AE (construction grid) appear. These match the production palette exactly. 07-Mono-Black is the exception: it has no fill, so it renders #000.

**Geometry check (05-Symbol-Primary, measured from the path data):**
- The 7 blade start anchors sit at radius 70.902 to 70.903 around the centre (298.771, 298.732).
- The angular steps are 51.428° and 51.429° (360/7 = 51.4286). The symmetry is exact.
- The minimum sampled radius of any blade is 70.9, and the blade-tip radius is 200.0. So the aperture Ø / D = **0.3545**. The guidelines say 0.355, and the construction-grid circle r = 77.993 / 220 gives 0.3545. **The centre is open.** No shape lies inside r = 70.9, and there is no centre dot or ring.
- The small variant and the app icon have aperture 0.312 D (12% smaller, as documented).

**Inlining collisions:** every file has `id="_02-Logo-Artwork"` plus `IB-Symbol`, `Blade-1-Accent` and `Blade-2` to `Blade-7`. Some also have `Wordmark-Outlined`, `icon-background` or `Construction_grid`. **Inlining two copies on one page (header and footer) creates duplicate IDs.** Strip all `id` and `data-name` attributes when inlining. There are no classes and no `<style>`, so there are no CSS collisions.

**Lockup measurements (01, viewBox units):**

| Measure | Value |
|---|---|
| Artwork bounding box | x 51.0 to 950.9, y 51.0 to 250.9. Artwork 899.9 × 199.9, ratio **4.50 : 1**. |
| Symbol | 197.5 × 199.9 |
| Wordmark | x 289.9 to 950.9 |
| Cap height ("I") | 75.6 = **0.378 × symbol height** |
| Gap | 41.4 = 0.21 × symbol width |
| viewBox padding | 51 = D/4 (D ≈ 203.8), so the shipped viewBox already carries the full clear space |
| Tight artwork crop | `viewBox="51 51 900 200"` |

---

## 3. PNG and favicon exports

PNG logos (256, 512, 1024 and 2048 px wide) are all RGBA with transparent backgrounds. Examples:
- 01 at 256 px is 256×78; at 1024 px it is 1024×309.
- 05 at 256 px is 256×259.
- 09 at 1024 px is 1024×1024.

`03-Logo-Exports/Favicon/`:

| File | Size | Transparency | Content |
|---|---|---|---|
| favicon.ico | 12 289 B | 5 PNG-compressed 32-bpp frames: **16, 24, 32, 48, 64**. It contains 16, 32 and 48. | Graphite tile with ivory small-variant blades and the vermilion blade. Checked by extracting each frame. |
| app-icon-16/24/32/48/64.png | 485 to 1801 B | **Opaque** (100% opaque, corner #111214) | same app-icon artwork |
| apple-touch-icon-180.png | 4839 B | Opaque, full bleed #111214 | correct for iOS (iOS applies its own rounding) |
| android-chrome-192.png / -512.png | 5096 / 14382 B | Opaque, full bleed | symbol extent from the canvas centre ≤ 0.365 × size, inside the 0.40 maskable safe zone, so **it can serve as both `any` and `maskable`** |
| symbol-small-16 to 512.png | 578 to 33 728 B | Transparent, graphite blades | **Invisible on dark browser tabs and dark UI.** Use on light backgrounds only. |

A visual check of the upscaled frames (ico-16, ico-32, app-icon-16, app-icon-32, symbol-small-32, apple-touch) confirmed:
- 7 blades
- vermilion upper right
- an open centre

There is **no `favicon.svg`** in the package.

---

## 4. Current brand-mark usage in the website (all to be replaced)

**The old mark:** the same six-ray path is copied everywhere:

`M53.45 33.44 L56.21 5.84 L43.79 5.84 L46.55 33.44 Z M66.24 45.27 … Z` (viewBox `0 0 100 100`)

- It has six separate tapered trapezoid rays, each 4 points, from r ≈ 16.6 to r ≈ 44.
- It is filled and stroked **#FF5C35** (stroke-width 4, round joins). So it is all vermilion.
- It is **not** the A1 mark: 6 straight rays versus 7 curved blades, no neutral blades, and no aperture geometry.
- The wordmark is **live text "innovia<b>BURST</b>"** in Space Grotesk (500/700). The brand spelling is "InnoviaBurst" in outlined Montserrat Bold.

### Source files (excluding `dist/`, `labs/v2/dist-integrated/`, `docs/`, `reports/`)

| # | Location | What |
|---|---|---|
| 1 | `labs/v2/partials/header.html:3-6` | `<a class="brand">`: six-ray `svg.brand-symbol` (line 4) + `span.brand-word` (line 5). Used by every V2 page, **including home**. `index.html:31` and `fr/index.html:32` are `<!--@header-->`; there is no inline header. |
| 2 | `labs/v2/partials/header.fr.html:4-5` | same, FR |
| 3 | `labs/v2/partials/footer.html:11` | `svg.foot-burst`: large decorative six-ray mark |
| 4 | `labs/v2/partials/footer.html:14` | `span.brand-word` in `.foot-row` |
| 5 | `labs/v2/partials/footer.fr.html:11, 14` | same, FR |
| 6 | `labs/v2/index.html:264`, `labs/v2/fr/index.html:265` | home inline footer `span.brand-word` (no symbol) |
| 7 | `labs/v2/contact/index.html:75`, `labs/v2/fr/contact/index.html:76` | `.intake-art`: large decorative six-ray SVG |
| 8 | `labs/v2/public/brand/burst-symbol.svg` | standalone six-ray SVG (#FF5C35), used as the SVG favicon |
| 9 | `labs/v2/index.html:10`, `labs/v2/fr/index.html:11` | `<link rel="icon" href="/brand/burst-symbol.svg">`. The home head is inline and has **no** favicon.ico, apple-touch or manifest links. |
| 10 | `labs/v2/partials/head.html:5-8` | favicon.ico, burst-symbol.svg, apple-touch-icon.png, site.webmanifest |
| 11 | `labs/v2/src/style.css:50-54` | `.brand`, `.brand-symbol` (26×26 px) |
| 12 | `labs/v2/src/style.css:52` | `.brand-symbol path { fill: var(--c-vermilion); stroke…; stroke-width: 4 }`. **This CSS would override the new SVG's fill attributes. It must be removed.** |
| 13 | `labs/v2/src/style.css:53-54, 152, 190, 221, 270` | `.brand-word` font sizes 21, 19 and 17 px (responsive), footer 16 px |
| 14 | `labs/v2/src/pages.css:221-222` | `.foot-burst` (clamp 140 to 300 px) and `.foot-burst path {fill/stroke vermilion}`. **This overrides fills too.** |
| 15 | `labs/v2/src/pages.css:227, 260` | `.foot-row .brand-word`; mobile `.foot-burst` 120 px |
| 16 | `labs/v2/src/burst-path.js:1` | `export const BURST_PATH = …` (six-ray). Not imported anywhere in `labs/v2/src`. Dead code. |
| 17 | `labs/v2/og.mjs:17, 24` | OG card generator (Playwright screenshot): six-ray SVG + text wordmark |
| 18 | `labs/v2/public/og/innoviaburst-en.jpg`, `-fr.jpg` | 1200×630 JPEGs showing the old mark + "innoviaBURST" (referenced by `labs/v2/vite.config.js:54`) |
| 19 | `src/components/layout/BurstWordmark.tsx:1-19` | React copy of the six-ray SVG (`fill/stroke #FF5C35`, 26 px) + text wordmark |
| 20 | `src/components/layout/Navbar.tsx:236` | `<BurstWordmark />` in a 60 px (mobile) or 72 px (md+) header (`:229`). Fallback aria-label "innoviaBURST, home" (`:233`); the i18n value is already "InnoviaBurst, home". |
| 21 | `src/components/layout/Footer.tsx:180` | `<BurstWordmark>` forced to a 20 px symbol and text-base |
| 22 | `src/components/SeoHead.tsx:29` | default OG `/og.jpg` |
| 23 | `public/og.jpg` | 1200×630: old six-ray mark + "innoviaBURST" + a 3D render. No generator script in the repo. |
| 24 | `src/seo/jsonld.ts:56-60` | `logo: { url: ${base}/logo.png }`, `image: ${base}/og.jpg`. `scripts/integrate-v2.mjs:126` copies this Organization block into the V2 pages. |
| 25 | `public/logo.png` | 512×512 RGB, opaque #101114 tile with the six-ray mark in #FF5C35 |
| 26 | `public/favicon.ico` | 3 PNG frames: 16, 32, 48. Old mark. |
| 27 | `public/favicon-16x16.png`, `favicon-32x32.png` | old mark, RGBA |
| 28 | `public/apple-touch-icon.png` | 180, RGB opaque, old mark |
| 29 | `public/android-chrome-192x192.png`, `-512x512.png` | RGB opaque, old mark |
| 30 | `public/site.webmanifest:2-3, 8-13` | name/short_name "innoviaBURST", theme/background #101114, icons 192 any, 512 any, 512 maskable |
| 31 | `pages/+onRenderHtml.tsx:19-23`, `pages/root/+onRenderHtml.tsx:31-35` | React head: favicon.ico, favicon-32/16 PNG, apple-touch, manifest |
| 32 | `nginx.prod.conf:274, 378` | cache rules for the favicon file names (regex `android-chrome-.*\.png` etc.). Keep the current file names to avoid touching nginx. |

**404 pages:**
- `labs/v2/404/index.html` uses `<!--@head-->`, `<!--@header-->` and `<!--@footer-->`. It is covered by the partials.
- `src/pages/NotFound.tsx` has no brand mark of its own.

**Menu sheets:**
- V2 `#menu-sheet` (`header.html:18-28`) contains no mark.
- The React mobile sheet (`Navbar.tsx:336+`) contains no mark.
- Both sit under the header, which keeps the brand.

**Other "innoviaBURST" spellings:**
- `public/site.webmanifest:2-3`
- `Navbar.tsx:233` fallback
- `BurstWordmark.tsx:1` comment
- `labs/v2/package.json:5`
- `deploy.sh:5` and `nginx.prod.conf:2` comments
- 8 + 9 V2 i18n title strings (`labs/v2/i18n/strings.en.json`, `fr.json`)

**Not logo usage, out of scope:**
- the 3D sculpture renders and models (`labs/v2/public/renders/*`, `models/*`)
- the `.logo` spans for Facturra and Sabboura in the work mockups

**Tests:** no test in `tests/` or `scripts/` asserts on the brand symbol or favicon files. `scripts/validate-jsonld.mjs:37` requires `logo` to exist. The theme tests assert `theme-color` #101114 / #f3f1eb, which is unaffected.

---

## 5. Palette reconciliation

| Brand | Site token(s) | Δ |
|---|---|---|
| Graphite #111214 | `--c-graphite` #101114 (V2); `--background` dark `225 11% 7%` = #101114 (React); `theme-color` #101114 | 1 step per channel. Contrast between them is 1.01:1, which is invisible. |
| Vermilion #FF5733 | `--c-vermilion` #FF5C35 (V2); `--primary` `12 100% 60%` = #FF5C33 (React) | small. #FF5733 on #101114 is 5.99:1 vs 6.14:1 for the current value. |
| Ivory #F4F2ED | `--c-ivory` #F3F1EB; `--background` light `45 25% 93.7%` = #F3F1EB | 1 to 2 steps, 1.01:1 |
| Titanium #A5A9AE | `--c-titanium` #92979D; React `--accent` #91969C | the site value is deliberately darker. It is used for **text** (6.42:1 on graphite, and `--c-titanium-ink` #5D6268 on ivory). #A5A9AE on ivory is only 2.09:1. |
| White #FFFFFF | not a token | |

**Recommendation: no global token change.**
- The site's values are within one or two RGB steps, and the vermilion is contrast-tuned for text.
- The logo must carry the exact brand colours, so embed the brand hex values in the logo SVG itself, with logo-scoped custom properties:
  - `--logo-accent: #FF5733`
  - `--logo-neutral: #111214` (light theme)
  - `--logo-neutral: #F4F2ED` (dark theme)
- Do not reuse `--c-vermilion` or `--ink` for the blades.
- Do not change `--c-titanium`. It is a text-contrast token.

Optional, low risk, owner's choice:
- Align `--c-vermilion` to #FF5733 (still 5.99:1 on graphite, text-safe for large and normal text at AA).
- React `--primary`: `11 100% 60%` ≈ #FF5733.
- Do the two together or not at all, so V2 and React stay identical. Not required.

Pre-existing inconsistency, unrelated to the logo: React light `--accent-strong` `12 79% 40%` is #B73615, while V2 `--c-vermilion-deep` is #C23A17.

---

## 6. Integration mapping

### 6.1 Inline symbol and lockup (header, footer, menu)

Build one sanitised inline SVG from **01-Horizontal-Primary.svg**. Its geometry is identical to 02, 07 and 08.

1. Crop to the artwork: `viewBox="51 51 900 200"`. Apply clear space with CSS margin so it does not double up.
2. Strip every `id` and `data-name`.
3. Set `fill="var(--logo-accent)"` on `Blade-1-Accent`, and `fill="var(--logo-neutral)"` on the other 6 blades and the 12 wordmark paths.
4. Define the custom properties per theme:
   - `[data-theme=dark]`: neutral = #F4F2ED. This reproduces 02-Reversed.
   - `[data-theme=light]`: neutral = #111214. This reproduces 01-Primary.
5. For mono use, set `--logo-accent: var(--logo-neutral)`. This reproduces 07 and 08.
6. Keep `aria-hidden="true"` on the SVG. The link keeps `aria-label="InnoviaBurst home"`.
7. **Delete** `.brand-symbol path {…}` (`style.css:52`) and `.foot-burst path {…}` (`pages.css:222`). Their fill and stroke rules override presentation attributes, and the stroke would fatten the blades.

The same SVG string serves the V2 partials and `BurstWordmark.tsx`. For example, generate `src/components/layout/brand-paths.ts` and `labs/v2/partials` from one script so the two copies cannot drift.

### 6.2 Recommended mapping

| Slot | Asset | Rendered size | Clear space (X = D/4 ≈ 0.255 × symbol height) |
|---|---|---|---|
| Desktop header, 72 px (V2 `.site-header`; React `md:h-[72px]`), dark theme | lockup (01 geometry) with the 02-Reversed colours | **height 32 px**: about 144 px wide, symbol 32 px, cap height 12.1 px | 8 px. 32 + 16 = 48 ≤ 72 |
| Desktop header, light theme | lockup with the 01-Primary colours | 32 px | 8 px |
| Mobile header, 60 px (< 768) | same lockup, theme colours | **height 28 px**: 126 px wide, above the 120 px minimum | 7 px. 28 + 14 = 42 ≤ 60 |
| Very narrow (< 340 px, if crowded) | symbol only (05/06 geometry) | 28 px (master; ≥ 24 px) | 7 px |
| V2 footer `.foot-row` (16 px text) and React footer `:180` (20 px symbol) | lockup, theme colours | **28 px tall** (≥ 120 px wide). Not 20 px: that would be 90 px wide, below the minimum. | 7 px |
| V2 footer large `.foot-burst` (140 to 300 px) and contact `.intake-art` | symbol 05/06 (master geometry), theme colours | unchanged sizes | n/a (decorative, `aria-hidden`) |
| SVG favicon (`/brand/burst-symbol.svg`, keep the URL) | **09-App-Icon.svg**, ids stripped (1.3 kB) | ≤ 32 px | It has its own graphite tile and uses the small-variant geometry, so it reads on both light and dark tabs. |
| favicon.ico | `Favicon/favicon.ico` (16/24/32/48/64) | | |
| favicon-16x16.png / favicon-32x32.png | `Favicon/app-icon-16.png` / `app-icon-32.png` (opaque tile, small variant) | | |
| apple-touch-icon.png | `Favicon/apple-touch-icon-180.png` (opaque) | | |
| android-chrome-192x192.png / -512x512.png | `Favicon/android-chrome-192.png` / `-512.png`, renamed to the current names | manifest `any` + `maskable` (safe-zone check passes) | |
| JSON-LD `logo` | keep the URL `https://innoviaburst.com/logo.png`; replace the file with `Favicon/android-chrome-512.png`, the same 512×512 opaque app-icon artwork | No code change in `jsonld.ts` or `integrate-v2.mjs`. | |
| site.webmanifest | name/short_name "InnoviaBurst"; colours may stay #101114 or move to #111214 | | |
| V2 home inline head (`index.html:10`, `fr/index.html:11`) | add favicon.ico, apple-touch and manifest links (as `partials/head.html:5-8`) | | |

**Small-size rule:**
- Use the 13 / small-variant geometry only at ≤ 24 px. The guidelines say 16 to 24 px, favicons and tiny UI icons only.
- At 25 to 32 px, either geometry is allowed. The master is preferred in UI; the favicon files already use the small variant.
- Never use the small variant in the header or footer at 28 to 32 px.
- The package has no ivory version of 13. Any in-UI tiny symbol on graphite would need an ivory recolour of 13 (fills only). The owner should sign that off as a derived asset.

### 6.3 OG images (no raster mockups)

The current cards (`public/og.jpg`, `labs/v2/public/og/innoviaburst-{en,fr}.jpg`) show the old mark and the "innoviaBURST" text wordmark, so they must be regenerated.

**Preferred: keep the typography identical.**
- In `labs/v2/og.mjs`, replace the `.brand` block (the six-ray SVG and the text) with the sanitised **02-Horizontal-Reversed** lockup inline, at about 40 px tall.
- Re-run on a machine with enough RAM. It needs Playwright.
- The headline fonts (Space Grotesk and IBM Plex Mono woff2) are only usable through the browser.

**No-browser alternative: sharp only.**
- Compose a 1200×630 SVG:
  - a graphite background
  - the 02-Reversed lockup paths (outlined, so no font is needed)
  - optionally the existing 3D sculpture render `renders/burst-hero-dark.webp` (a real render, not a mockup; it does not show the old mark) composited on the right with `sharp().composite()`
- Rasterise it with `sharp(Buffer.from(svg)).jpeg({quality: 88})`.
- Limit: the headline text cannot be typeset by sharp/librsvg from the repo's woff2-only fonts (there are no TTF/OTF files and no opentype.js). The no-browser card is therefore lockup-only, or lockup plus the render.
- Generate `public/og.jpg` the same way. No script for it exists in the repo today.

---

## 7. Blockers and decisions

1. **Owner sign-off on the vector:**
   - The QC report states the A1 board was missing and that the symbol is a mockup reconstruction (IoU 0.81).
   - If the owner confirms this vector is the approved A1, there is no blocker.
2. **Wordmark change is visible:**
   - The site's text "innovia**BURST**" (Space Grotesk) becomes the outlined "InnoviaBurst" (Montserrat Bold) in SVG.
   - `span.brand-word` is currently the reported LCP element on slow-JS runs (`docs/v2.1/baseline/a11y/slowjs-results.txt`). The LCP element will change, so expect baseline diffs, not a regression.
3. **Inlining hygiene:** strip the duplicate IDs, and remove the two CSS `path {fill/stroke}` overrides (`style.css:52`, `pages.css:222`). Without that the new SVG renders all vermilion and stroked.
4. **07-Mono-Black has no fill:** it renders #000, not #111214. Use the themed inline SVG instead of this file.
5. **Derived assets need owner approval:** there is no favicon.svg and no ivory small-variant in the package. The mapping above avoids both by using 09-App-Icon.svg as the SVG favicon.
6. **OG regeneration** needs either Playwright (RAM) or acceptance of a lockup-only sharp card.
