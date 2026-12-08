/**
 * Routes served as static V2 documents (see components/V2Gate.tsx and
 * scripts/integrate-v2.mjs). Flat, basename-stripped paths.
 *
 * A react-router client navigation to one of these pushes a history entry and
 * then V2Gate hands over with location.assign, which leaves a dead entry behind
 * and breaks the Back button. Links to them must therefore be real document
 * loads: use <SiteLink>, which adds `reloadDocument` for these paths.
 */
export const V2_ROUTES = [
  "/",
  "/works",
  "/work/sabboura",
  "/capabilities",
  "/lab",
  "/about",
  "/contact",
] as const;

/** True when a flat in-app path (hash and query ignored) is a V2 document. */
export function isV2Route(path: string): boolean {
  const clean = path.split("#")[0].split("?")[0].replace(/\/+$/, "") || "/";
  return (V2_ROUTES as readonly string[]).includes(clean);
}
