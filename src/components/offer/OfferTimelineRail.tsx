import { useEffect, useRef, useState } from "react";

interface TimelineStep {
  week: string;
  activities: string[];
}

/**
 * The delivery timeline as a rail: horizontal on desktop, vertical on mobile.
 *
 * The final node is the go-live node and is the only one in orange — it is the
 * outcome the reader is buying, and orange is reserved for exactly that kind of
 * accent in this design system.
 *
 * Motion (P1): the connecting stroke draws itself once the rail scrolls into
 * view, and the nodes fade up behind it. Three properties make that safe:
 *
 *  - SSR / no-JS renders the FINAL state (stroke fully drawn, nodes visible).
 *    The hidden state is only applied after `armed` flips in an effect, which
 *    never runs on the server — so a crawler or a JS-less visitor sees the
 *    finished rail, and hydration has nothing to mismatch on.
 *  - `prefers-reduced-motion: reduce` returns before arming, so the rail simply
 *    never animates — no transition is ever attached.
 *  - The observer disconnects after the first intersection; this animates once.
 */
export function OfferTimelineRail({ steps }: { steps: TimelineStep[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [armed, setArmed] = useState(false);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (typeof IntersectionObserver === "undefined") return;

    setArmed(true);
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setRevealed(true);
          io.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Only ever true on the client, after we've confirmed motion is allowed.
  const pending = armed && !revealed;

  const fillStyle = (axis: "X" | "Y") => ({
    transform: pending ? `scale${axis}(0)` : "none",
    transition: armed ? "transform 1100ms ease-out" : undefined,
  });

  const nodeStyle = (i: number) => ({
    opacity: pending ? 0 : 1,
    transform: pending ? "translateY(6px)" : "none",
    transition: armed ? `opacity 420ms ease-out ${180 + i * 130}ms, transform 420ms ease-out ${180 + i * 130}ms` : undefined,
  });

  // ONE list in the DOM. It reads as a vertical rail under 640px and as a
  // horizontal one from 640px up, by CSS alone, so crawlers and screen readers
  // meet each step exactly once.
  return (
    <div ref={ref} className="relative">
      {/* Connector, vertical (phones) */}
      <span className="absolute bottom-2 left-[6px] top-2 w-0.5 bg-border sm:hidden" aria-hidden="true">
        <span className="block h-full w-full origin-top bg-secondary" style={fillStyle("Y")} />
      </span>
      {/* Connector, horizontal (640px and up): inset by half a column each side */}
      <span
        className="absolute top-[6px] hidden h-0.5 bg-border sm:block"
        style={{ left: `calc(50% / ${steps.length})`, right: `calc(50% / ${steps.length})` }}
        aria-hidden="true"
      >
        <span className="block h-full w-full origin-left bg-secondary" style={fillStyle("X")} />
      </span>

      <ol
        className="relative space-y-6 pl-7 sm:grid sm:gap-4 sm:space-y-0 sm:pl-0 sm:[grid-template-columns:repeat(var(--rail-cols),minmax(0,1fr))]"
        style={{ ["--rail-cols" as string]: steps.length }}
      >
        {steps.map((step, i) => {
          const isLast = i === steps.length - 1;
          return (
            <li key={i} className="relative min-w-0 sm:text-center" style={nodeStyle(i)}>
              <span
                className={`absolute -left-7 top-1 block h-3.5 w-3.5 rounded-full ring-4 ring-background sm:static sm:mx-auto sm:mb-4 ${
                  isLast ? "bg-orange" : "bg-secondary"
                }`}
                aria-hidden="true"
              />
              <p className={`mb-2 font-mono text-xs font-medium uppercase tracking-[0.08em] ${isLast ? "text-orange-dark" : "text-accent-strong"}`}>
                {step.week}
              </p>
              <ul className="list-disc space-y-1.5 pl-4 marker:text-secondary/60 sm:list-none sm:pl-0">
                {step.activities.map((activity, j) => (
                  <li key={j} className="text-xs leading-snug text-muted-foreground sm:text-balance">
                    {activity}
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
