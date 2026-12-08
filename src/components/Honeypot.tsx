import { forwardRef } from "react";
import { HONEYPOT_NAME } from "@/lib/honeypot";

/**
 * Hidden decoy field. People never see or reach it (off-screen, out of the tab
 * order, hidden from assistive tech); scripts that fill every input do. A form
 * that finds a value here drops the submission quietly and shows its normal
 * success state, so nothing tells the bot it was caught.
 *
 * It is never added to the lead payload, so the EmailJS contract is unchanged.
 */
export const Honeypot = forwardRef<HTMLInputElement>(function Honeypot(_, ref) {
  return (
    // No label text at all: a text node here would end up in the page's visible
    // text (innerText, copy and paste, crawlers) even though it is off-screen.
    <div aria-hidden="true" className="sr-only pointer-events-none">
      <input ref={ref} type="text" name={HONEYPOT_NAME} tabIndex={-1} autoComplete="off" defaultValue="" aria-hidden="true" />
    </div>
  );
});
