import { forwardRef } from "react";
import { Link, type LinkProps } from "react-router-dom";
import { isV2Route } from "@/lib/v2-routes";

/**
 * Drop-in replacement for react-router's <Link>.
 *
 * Same props, same locale-aware href (the router basename still applies). The
 * only difference: when the target is a V2 document (home, works, capabilities,
 * lab, about, contact, the Sabboura case study) the link is a real page load
 * (`reloadDocument`) instead of a client-side navigation, so the browser Back
 * button keeps working.
 */
export const SiteLink = forwardRef<HTMLAnchorElement, LinkProps>(function SiteLink(
  { to, reloadDocument, ...rest },
  ref,
) {
  const pathname = typeof to === "string" ? to : to.pathname ?? "";
  const isDocument = reloadDocument ?? (pathname !== "" && isV2Route(pathname));
  return <Link ref={ref} to={to} reloadDocument={isDocument} {...rest} />;
});
