import type { ReactNode } from "react";

/**
 * The V2 pages (home, works, Sabboura case study, capabilities, lab, about, contact) are
 * static documents written over the React pre-render by scripts/integrate-v2.mjs. A
 * react-router client-side navigation would render the old React component instead, so
 * when the app navigates to one of them we hand over to the browser for a real page load.
 *
 * On the first load (hydration of the document the server sent) the children render as
 * usual. That keeps the old page working if V2 is ever switched off (IB_SKIP_V2=1) and
 * rules out a reload loop.
 */
const BOOT_PATH = typeof window !== "undefined" ? window.location.pathname : "";

export function V2Gate({ children }: { children: ReactNode }) {
  if (typeof window !== "undefined" && window.location.pathname !== BOOT_PATH) {
    window.location.assign(window.location.href);
    return null;
  }
  return <>{children}</>;
}
