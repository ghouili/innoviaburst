import { forwardRef } from "react";
import { Link, type LinkProps } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { isV2Route } from "@/lib/v2-routes";
import { DEFAULT_LOCALE, isLocale } from "@/lib/i18n-routing";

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
  // "/capabilities/#web" is still the Capabilities document: the hash and query do not change the page
  const pathname = (typeof to === "string" ? to : to.pathname ?? "").split(/[?#]/)[0];
  const isDocument = reloadDocument ?? (pathname !== "" && isV2Route(pathname));
  const { i18n } = useTranslation();
  // Home is always written "/en/" or "/fr/" (with the trailing slash), the same
  // URL the studio pages and the sitemap use. react-router would print "/en".
  if (typeof to === "string" && /^\/(#.*)?$/.test(to)) {
    const seg = (i18n.language || DEFAULT_LOCALE).slice(0, 2);
    const locale = isLocale(seg) ? seg : DEFAULT_LOCALE;
    const { replace: _r, state: _s, preventScrollReset: _p, relative: _rel, unstable_viewTransition: _v, ...anchorProps } = rest as Record<string, unknown>;
    return <a ref={ref} href={`/${locale}/${to.slice(1)}`} {...(anchorProps as React.AnchorHTMLAttributes<HTMLAnchorElement>)} />;
  }
  return <Link ref={ref} to={to} reloadDocument={isDocument} {...rest} />;
});
