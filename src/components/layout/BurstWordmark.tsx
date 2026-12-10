import logo from "./brand-logo.json";

/**
 * The InnoviaBurst A1 "Sculpted" lockup, identical to the V2 pages: the same path data, generated from the approved
 * vectors by scripts/brand/logo.mjs (brand-logo.json). The vermilion blade keeps its exact brand colour; the six
 * neutral blades and the wordmark take --logo-neutral (graphite on light, ivory on dark; src/index.css).
 * Decorative: the link around it carries the accessible name.
 */
export function BurstWordmark({ className = "", tone = "auto" }: { className?: string; tone?: "auto" | "onDark" }) {
  return (
    <svg
      viewBox={logo.lockup.viewBox}
      aria-hidden="true"
      focusable="false"
      className={`block h-7 w-auto md:h-8 ${className}`}
      style={{ color: tone === "onDark" ? "#F4F2ED" : "var(--logo-neutral)" }}
    >
      {logo.lockup.paths.map((p, i) => (
        <path key={i} d={p.d} fill={p.accent ? "#ff5733" : "currentColor"} />
      ))}
    </svg>
  );
}
