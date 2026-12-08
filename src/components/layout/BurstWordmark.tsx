/** innoviaBURST wordmark with the six-ray burst, identical to the V2 pages (labs/v2/partials/header.html). */
export function BurstWordmark({ className = "", tone = "auto" }: { className?: string; tone?: "auto" | "onDark" }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg viewBox="0 0 100 100" aria-hidden="true" className="w-[26px] h-[26px]">
        <path
          fill="#FF5C35"
          stroke="#FF5C35"
          strokeWidth={4}
          strokeLinejoin="round"
          d="M53.45 33.44 L56.21 5.84 L43.79 5.84 L46.55 33.44 Z M66.24 45.27 L89.96 35.79 L84.13 24.82 L63.00 39.18 Z M62.22 61.70 L83.22 78.08 L89.80 67.55 L65.87 55.85 Z M46.55 66.56 L43.79 94.16 L56.21 94.16 L53.45 66.56 Z M34.13 55.85 L11.60 66.67 L18.18 77.21 L37.78 61.70 Z M37.78 38.30 L17.01 22.06 L10.43 32.60 L34.13 44.15 Z"
        />
      </svg>
      <span className={`font-display text-[19px] font-medium leading-none md:text-[21px] tracking-[-0.03em] ${tone === "onDark" ? "text-[#F3F1EB]" : "text-foreground"}`}>
        innovia<b className="ml-[0.05em] font-bold">BURST</b>
      </span>
    </span>
  );
}
