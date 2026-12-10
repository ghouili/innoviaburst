// The InnoviaBurst A1 "Sculpted" logo, generated from the approved vector exports in brand/a1/
// (copied unmodified from BRAND\V2-FINAL\03-Logo-Exports\SVG; owner-approved 2026-12-10).
// One source for every inline copy: the V2 pages (labs/v2/vite.config.js replaces <!--@logo-->, <!--@logo-img-->
// and <!--@symbol-->), React (src/components/layout/brand-logo.json, written by `node scripts/brand/logo.mjs`)
// and the share cards (labs/v2/og.mjs).
// The vermilion blade keeps its exact brand colour; the six neutral blades and the wordmark are currentColor, so the
// page sets them per theme (--logo-neutral: graphite #111214 on light, ivory #F4F2ED on dark). ids are dropped so
// header and footer copies never collide.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ACCENT = "#ff5733";

function paths(file) {
  const svg = readFileSync(path.join(root, "brand/a1", file), "utf8");
  return [...svg.matchAll(/<path\b[^>]*?\sd="([^"]+)"[^>]*?\sfill="([^"]+)"/g)].map((m) => ({ d: m[1], accent: m[2].toLowerCase() === ACCENT }));
}

// viewBoxes: the lockup cropped to its artwork (clear space comes from layout); the symbol to its blade circle
// (centre 298.77, 298.73; blade tips at r = 200)
export const LOGO = {
  lockup: { viewBox: "51 51 900 200", paths: paths("InnoviaBurst-Logo-01-Horizontal-Primary.svg") },
  symbol: { viewBox: "97.77 97.73 402 402", paths: paths("InnoviaBurst-Logo-05-Symbol-Primary.svg") },
  accent: ACCENT,
};

const body = (p) => p.map((x) => `<path d="${x.d}" fill="${x.accent ? ACCENT : "currentColor"}"/>`).join("");
/** decorative (inside a labelled link, or art): aria-hidden */
export const lockupSvg = (cls = "brand-logo") => `<svg class="${cls}" viewBox="${LOGO.lockup.viewBox}" aria-hidden="true" focusable="false">${body(LOGO.lockup.paths)}</svg>`;
/** standalone logo: an image named InnoviaBurst */
export const lockupImg = (cls = "brand-logo") => `<svg class="${cls}" viewBox="${LOGO.lockup.viewBox}" role="img" aria-label="InnoviaBurst" focusable="false">${body(LOGO.lockup.paths)}</svg>`;
export const symbolSvg = (cls = "brand-sym") => `<svg class="${cls}" viewBox="${LOGO.symbol.viewBox}" aria-hidden="true" focusable="false">${body(LOGO.symbol.paths)}</svg>`;
/** the SVG favicon: the approved app icon (graphite tile, small-size geometry), ids removed */
export const appIconSvg = () => readFileSync(path.join(root, "brand/a1/InnoviaBurst-Logo-09-App-Icon.svg"), "utf8")
  .replace(/<\?xml[^>]*>\s*/, "").replace(/\s(id|data-name)="[^"]*"/g, "").replace(/>\s+</g, "><").trim() + "\n";

export const replaceTokens = (html) => html
  .replaceAll("<!--@logo-img-->", lockupImg())
  .replaceAll("<!--@logo-->", lockupSvg())
  .replaceAll("<!--@symbol-->", symbolSvg());

// node scripts/brand/logo.mjs : (re)writes the generated files
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const json = JSON.stringify({ lockup: LOGO.lockup, symbol: LOGO.symbol }, null, 0) + "\n";
  writeFileSync(path.join(root, "src/components/layout/brand-logo.json"), json);
  writeFileSync(path.join(root, "labs/v2/public/brand/burst-symbol.svg"), appIconSvg());
  console.log("wrote src/components/layout/brand-logo.json, labs/v2/public/brand/burst-symbol.svg",
    `(lockup ${LOGO.lockup.paths.length} paths, symbol ${LOGO.symbol.paths.length} paths)`);
}
