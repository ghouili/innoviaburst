/**
 * Abstract "product view" for the offer sticky card: a hairline app frame with
 * the three things every MVP ships with (auth, a chart, a user list).
 *
 * Deliberately abstract: no invented screenshots, no metrics, no product name.
 * It reads as "this is what a shipped app looks like" without claiming a
 * specific client build. Purely decorative, so it is hidden from assistive tech
 * and the card's text carries all the meaning.
 *
 * V2 drawing style: ink hairlines on the page surface, tokens only, and one
 * vermilion accent (the auth submit action).
 */
export function OfferProductVisual({ className = "" }: { className?: string }) {
  const ink = "hsl(var(--foreground))";
  const hair = "var(--line-strong)";
  const soft = "hsl(var(--border))";
  return (
    <svg
      viewBox="0 0 320 150"
      className={`w-full h-auto border-b border-input ${className}`}
      role="presentation"
      aria-hidden="true"
      focusable="false"
      fill="none"
    >
      {/* Title bar */}
      <line x1="0" y1="20.5" x2="320" y2="20.5" stroke={hair} strokeWidth="1" />
      <rect x="11" y="7" width="6" height="6" stroke={hair} strokeWidth="1" />
      <rect x="23" y="7" width="6" height="6" stroke={hair} strokeWidth="1" />
      <rect x="35" y="7" width="6" height="6" stroke={hair} strokeWidth="1" />

      {/* Panel 1: auth */}
      <rect x="12.5" y="32.5" width="88" height="104" stroke={hair} strokeWidth="1" />
      <circle cx="56" cy="50" r="7" stroke={ink} strokeWidth="1.2" />
      <path d="M44 66a12 9 0 0 1 24 0" stroke={ink} strokeWidth="1.2" />
      <rect x="24.5" y="76.5" width="64" height="9" stroke={soft} strokeWidth="1" />
      <rect x="24.5" y="90.5" width="64" height="9" stroke={soft} strokeWidth="1" />
      {/* the single vermilion accent: the submit action */}
      <rect x="24" y="108" width="64" height="14" fill="hsl(var(--primary))" />

      {/* Panel 2: chart */}
      <rect x="110.5" y="32.5" width="98" height="104" stroke={hair} strokeWidth="1" />
      <line x1="122" y1="46.5" x2="156" y2="46.5" stroke={ink} strokeWidth="1.2" />
      <line x1="122" y1="124.5" x2="197" y2="124.5" stroke={soft} strokeWidth="1" />
      <rect x="122.5" y="104.5" width="13" height="20" stroke={ink} strokeWidth="1" />
      <rect x="142.5" y="92.5" width="13" height="32" stroke={ink} strokeWidth="1" />
      <rect x="162.5" y="78.5" width="13" height="46" stroke={ink} strokeWidth="1" />
      <rect x="182.5" y="64.5" width="13" height="60" stroke={ink} strokeWidth="1" />

      {/* Panel 3: user list */}
      <rect x="218.5" y="32.5" width="90" height="104" stroke={hair} strokeWidth="1" />
      {[52, 78, 104].map((y) => (
        <g key={y}>
          <circle cx="234" cy={y} r="6" stroke={ink} strokeWidth="1" />
          <line x1="248" y1={y - 2.5} x2="294" y2={y - 2.5} stroke={ink} strokeWidth="1.2" />
          <line x1="248" y1={y + 3.5} x2="278" y2={y + 3.5} stroke={soft} strokeWidth="1" />
        </g>
      ))}
    </svg>
  );
}
