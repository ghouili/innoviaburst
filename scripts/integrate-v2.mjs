#!/usr/bin/env node
/**
 * Integrate the V2 design (labs/v2) into the production web root.
 *
 * Runs after the Vike pre-render (postbuild). It builds labs/v2 in integrated mode, then
 * moves its pages onto the production URL scheme and overwrites the React pages they
 * replace. Every other production route (offers, legal, training, landing pages)
 * stays exactly as Vike rendered it.
 *
 *   V2 source page        ->  /en/...                     /fr/...
 *   /                     ->  /en/                        /fr/
 *   /work/                ->  /en/works/                  /fr/works/
 *   /work/sabboura/       ->  /en/work/sabboura/          /fr/work/sabboura/
 *   /capabilities/        ->  /en/capabilities/           /fr/capabilities/
 *   /lab/                 ->  /en/lab/                    /fr/lab/
 *   /about/               ->  /en/about/                  /fr/about/
 *   /contact/             ->  /en/contact/                /fr/contact/
 *   /404/ (if it exists)  ->  /en/404/ and /404.html      /fr/404/        (noindex, no canonical)
 *
 * Links inside the pages are rewritten with the same map. Any other internal link
 * (/privacy/, /ai-ops-sprint/ ...) is prefixed with the page's locale so it lands on the
 * production React page. V2's own robots.txt and sitemap.xml are never copied: the
 * production ones (scripts/generate-sitemap.mjs) stay authoritative.
 *
 * Guards: the build fails if an integrated page still carries a prototype label or a
 * "coming soon" title (see assertShippable below), so a half-finished page cannot ship.
 *
 * Skip with IB_SKIP_V2=1 (rollback switch: rebuild without it and the old pages return).
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LAB = path.join(ROOT, "labs/v2");
const SRC = path.join(LAB, "dist-integrated");
const WEB = fs.existsSync(path.join(ROOT, "dist/client")) ? path.join(ROOT, "dist/client") : path.join(ROOT, "dist");
const SITE = (process.env.VITE_SITE_URL || "https://innoviaburst.com").replace(/\/$/, "");
const log = (...a) => console.log("[integrate-v2]", ...a);

if (process.env.IB_SKIP_V2 === "1") { log("IB_SKIP_V2=1, keeping the React pages."); process.exit(0); }
// labs/v2 builds with Vite 8, which needs Node ^20.19 or >=22.12 (the production app itself is on Vite 5)
const [maj, min] = process.versions.node.split(".").map(Number);
if (!((maj === 20 && min >= 19) || (maj === 22 && min >= 12) || maj > 22)) {
  console.error(`[integrate-v2] Node ${process.versions.node} is too old for the V2 build (needs ^20.19 or >=22.12). Upgrade Node on the server, or build with IB_SKIP_V2=1 to ship the React pages.`);
  process.exit(1);
}

// 1. build V2 (its own dependencies live in labs/v2)
if (!fs.existsSync(path.join(LAB, "node_modules/vite"))) {
  log("installing labs/v2 dependencies");
  // npm ci installs exactly what the lock file pins (reproducible on the server)
  execSync(fs.existsSync(path.join(LAB, "package-lock.json")) ? "npm ci --no-audit --no-fund" : "npm install --no-audit --no-fund", { cwd: LAB, stdio: "inherit" });
}
log("building labs/v2 (integrated)");
execSync("npx vite build", { cwd: LAB, stdio: "inherit", env: { ...process.env, IB_INTEGRATED: "1", SITE_URL: SITE } });

// 2. page map: V2 path (no locale) -> production flat path
const PAGES = { "": "", "work/": "works/", "work/sabboura/": "work/sabboura/", "capabilities/": "capabilities/", "lab/": "lab/", "about/": "about/", "contact/": "contact/" };
const v2Paths = Object.keys(PAGES);

function mapPath(p, loc) {
  // p is an absolute site path as written in V2 (/, /work/, /fr/lab/, /privacy/ ...)
  let rest = p.replace(/^\/+/, "");
  let l = loc;
  // an explicit locale prefix wins (keeps the mapping idempotent)
  if (/^(en|fr)(\/|$)/.test(rest)) { l = rest.slice(0, 2); rest = rest.slice(3); }
  const [pathOnly, hash = ""] = rest.split("#");
  const [clean, query = ""] = pathOnly.split("?");
  const key = clean === "" ? "" : clean.endsWith("/") ? clean : clean + "/";
  // static assets are served from the root unchanged
  if (/^(assets|renders|posters|models|brand|tex|og|fonts)\//.test(clean) || /\.[a-z0-9]{2,12}$/i.test(clean)) return p;
  const target = key in PAGES ? PAGES[key] : key;
  // production style: no trailing slash except the locale home (/en/), same as the sitemap
  const tgt = target.replace(/\/$/, "");
  return `/${l}/${tgt}${query ? "?" + query : ""}${hash ? "#" + hash : ""}`;
}

function rewrite(html, loc) {
  const esc0 = SITE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // language switch and hreflang alternates point at the other locale
  html = html.replace(/<a class="lang" href="([^"]*)" hreflang="(en|fr)"/g, (_, p, l) => `<a class="lang" href="${mapPath(p, l)}" hreflang="${l}"`);
  html = html.replace(new RegExp(`<link rel="alternate" hreflang="(en|fr|x-default)" href="${esc0}(/[^"]*)"`, "g"), (_, l, p) => `<link rel="alternate" hreflang="${l}" href="${SITE}${mapPath(p, l === "fr" ? "fr" : "en")}"`);
  // internal hrefs
  html = html.replace(/href="(\/[^"]*)"/g, (_, p) => `href="${mapPath(p, loc)}"`);
  // absolute canonical / alternate / og:url on the production domain
  const esc = SITE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  html = html.replace(new RegExp(`(href|content)="${esc}(/[^"]*)"`, "g"), (_, a, p) => {
    if (/\.(jpg|png|webp|svg)$/i.test(p)) return `${a}="${SITE}${p}"`;
    return `${a}="${SITE}${mapPath(p, loc)}"`;
  });
  // the language links point at the counterpart page in the other locale
  return html;
}

// 3. structured data: keep what production emitted. Pages V2 replaces (home, about, works)
// carry their React JSON-LD over unchanged. New pages get the Organization and WebSite blocks
// from the locale's home plus a BreadcrumbList.
const LD = /<script[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi;
const harvest = (file) => (fs.existsSync(file) ? fs.readFileSync(file, "utf8").match(LD) || [] : []);
const NAMES = { en: { "": "Home", "works/": "Work", "work/sabboura/": "Sabboura", "capabilities/": "Capabilities", "lab/": "Lab", "about/": "About", "contact/": "Contact" },
  fr: { "": "Accueil", "works/": "Réalisations", "work/sabboura/": "Sabboura", "capabilities/": "Expertises", "lab/": "Lab", "about/": "À propos", "contact/": "Contact" } };
// The service pathways on /capabilities (anchors #consulting, #web, #mobile, #integration, #ai), described as
// schema.org Services provided by the Organization, so search and answer engines see the same offer as visitors.
const PATHWAYS = {
  en: [["consulting", "Consulting and scoping", "Discovery, scoping and technical advice before a product, integration or AI project is built."],
    ["web", "Web platform development", "Websites, web apps, customer portals and SaaS products, designed and engineered end to end."],
    ["mobile", "Mobile app development", "iOS and Android apps in Flutter or React Native, with their back end and admin tools."],
    ["integration", "Systems integration and automation", "Integrations between CRM, helpdesk, invoicing and ERP systems, with logging, alerts and retries."],
    ["ai", "AI workflow automation", "AI steps inside business processes: sorting, extraction and copilots, with human approval."]],
  fr: [["consulting", "Conseil et cadrage", "Découverte, cadrage et conseil technique avant de construire un produit, une intégration ou un projet IA."],
    ["web", "Développement de plateformes web", "Sites, applications web, portails clients et produits SaaS, conçus et développés de bout en bout."],
    ["mobile", "Développement d'applications mobiles", "Applications iOS et Android en Flutter ou React Native, avec leur back-end et leurs outils d'administration."],
    ["integration", "Intégration de systèmes et automatisation", "Intégrations entre CRM, support, facturation et ERP, avec journalisation, alertes et relances."],
    ["ai", "Automatisation de processus par l'IA", "Des étapes IA dans les processus métier : tri, extraction et copilotes, avec validation humaine."]],
};
// one block per Service, like the rest of the site's JSON-LD (scripts/validate-jsonld.mjs wants a top-level @type)
const pathwayLd = (loc) => PATHWAYS[loc].map(([id, name, description]) => `<script type="application/ld+json">${JSON.stringify({
  "@context": "https://schema.org", "@type": "Service", "@id": `${SITE}/${loc}/capabilities#${id}`, url: `${SITE}/${loc}/capabilities#${id}`,
  name, description, serviceType: name, provider: { "@id": `${SITE}/#organization` }, areaServed: ["Europe", "Africa"], inLanguage: loc,
})}</script>`);
// The Work index (/works) as a CollectionPage: the projects in page order, each with its anchor and, where one is
// published, its labelled image. Names only: descriptions and status live on the page (labs/v2/work/index.html).
const PORTFOLIO = [
  ["facturra", "Facturra", "facturra-v2-design-preview"], ["sabboura", "Sabboura", "sabboura"], ["tnajem", "Tnajem", "tnajem"],
  ["simplify", "Simplify for Kids", "simplify-for-kids"], ["styly", "Styly", "styly"],
  ["client-site-paris", { en: "Local services website", fr: "Site de services locaux" }],
  ["client-site-tunisia", { en: "Corporate website", fr: "Site institutionnel" }],
  ["erp", { en: "Internal ERP", fr: "ERP interne" }, "nda-erp-illustration"], ["lms", { en: "White-label LMS", fr: "LMS en marque blanche" }, "nda-lms-illustration"],
];
const portfolioLd = (loc) => `<script type="application/ld+json">${JSON.stringify({
  "@context": "https://schema.org", "@type": "CollectionPage", "@id": `${SITE}/${loc}/works#collection`, url: `${SITE}/${loc}/works`,
  name: NAMES[loc]["works/"], inLanguage: loc, isPartOf: { "@id": `${SITE}/#website` }, publisher: { "@id": `${SITE}/#organization` },
  mainEntity: { "@type": "ItemList", itemListElement: PORTFOLIO.map(([id, name, img], i) => ({
    "@type": "ListItem", position: i + 1, url: `${SITE}/${loc}/works#${id}`,
    item: { "@type": "CreativeWork", name: typeof name === "string" ? name : name[loc], url: `${SITE}/${loc}/works#${id}`, ...(img ? { image: `${SITE}/images/portfolio/${img}-1600.webp` } : {}) },
  })) },
})}</script>`;
const ld = {}, meta = {};
for (const loc of ["en", "fr"]) {
  const home = harvest(path.join(WEB, loc, "index.html"));
  const org = home.filter((b) => /"(Organization|WebSite|ProfessionalService)"/.test(b));
  for (const p of v2Paths) {
    const prev = harvest(path.join(WEB, loc, PAGES[p], "index.html"));
    const keep = prev.length && /"(Organization|WebSite|WebPage|BreadcrumbList|AboutPage|CollectionPage)"/.test(prev.join(" ")) && !/NotFound|404/.test(prev.join(" "));
    // pages that already rank keep their search title and description
    if (["", "about/"].includes(PAGES[p]) && fs.existsSync(path.join(WEB, loc, PAGES[p], "index.html"))) { // /works was a "Coming soon" page: it takes the V2 title
      const old = fs.readFileSync(path.join(WEB, loc, PAGES[p], "index.html"), "utf8");
      const t = (old.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1];
      const d = (old.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i) || [])[1];
      if (t && !/not found|404|coming soon|bient[oô]t/i.test(t)) meta[loc + p] = { t, d };
    }
    if (keep && ["", "works/", "about/"].includes(PAGES[p]) && !/coming[- ]soon|bient[oô]t/i.test(prev.join(" "))) {
      ld[loc + p] = PAGES[p] === "works/" ? [...prev.filter((b) => !/"CollectionPage"/.test(b)), portfolioLd(loc)] : prev;
      continue;
    }
    const crumbs = [{ name: NAMES[loc][""], url: `${SITE}/${loc}/` }];
    if (PAGES[p] === "work/sabboura/") crumbs.push({ name: NAMES[loc]["works/"], url: `${SITE}/${loc}/works` });
    if (PAGES[p]) crumbs.push({ name: NAMES[loc][PAGES[p]], url: `${SITE}/${loc}/${PAGES[p].replace(/\/$/, "")}` });
    const bc = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: c.url })) };
    ld[loc + p] = [...org, `<script type="application/ld+json">${JSON.stringify(bc)}</script>`, ...(PAGES[p] === "capabilities/" ? pathwayLd(loc) : []), ...(PAGES[p] === "works/" ? [portfolioLd(loc)] : [])];
  }
}

// 3b. shippability guard. Nothing marked as a prototype and no "coming soon" title may reach
// production. The word itself is refused, case-insensitive, with one narrow exception: the
// process step that is literally named "Prototype" (a heading on the home and about pages).
// Add to ALLOWED_PROTOTYPE only for real copy, never for a label.
const ALLOWED_PROTOTYPE = [/<h[2-6][^>]*>\s*Prototype\s*<\/h[2-6]>/g];
const problems = [];
function assertShippable(html, label) {
  let body = html;
  for (const re of ALLOWED_PROTOTYPE) body = body.replace(re, "");
  const hit = body.match(/.{0,40}prototype.{0,40}/i);
  if (hit) problems.push(`${label}: contains "prototype" near: ${hit[0].replace(/\s+/g, " ").trim()}`);
  const title = (html.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || "";
  if (!title.trim()) problems.push(`${label}: empty or missing <title>`);
  if (/coming soon|bient[oô]t/i.test(title)) problems.push(`${label}: title says "${title}"`);
}

// 4. pages. Everything is prepared in memory first and written only when every page passed
// the guard, so a failed check never leaves dist/client half replaced.
const out = [];
let n = 0;
for (const loc of ["en", "fr"]) {
  for (const p of v2Paths) {
    const from = path.join(SRC, loc === "fr" ? "fr" : "", p, "index.html");
    if (!fs.existsSync(from)) throw new Error(`missing V2 page ${from}`);
    const to = path.join(WEB, loc, PAGES[p], "index.html");
    let html = rewrite(fs.readFileSync(from, "utf8"), loc);
    if (ld[loc + p]?.length) html = html.replace("</head>", ld[loc + p].join("\n") + "\n</head>");
    const m = meta[loc + p];
    if (m) {
      html = html.replace(/<title>[^<]*<\/title>/, `<title>${m.t}</title>`).replace(/(<meta property="og:title" content=")[^"]*"/, `$1${m.t}"`).replace(/(<meta name="twitter:title" content=")[^"]*"/, `$1${m.t}"`);
      if (m.d) html = html.replace(/(<meta name="description" content=")[^"]*"/, `$1${m.d}"`).replace(/(<meta property="og:description" content=")[^"]*"/, `$1${m.d}"`).replace(/(<meta name="twitter:description" content=")[^"]*"/, `$1${m.d}"`);
    }
    assertShippable(html, `/${loc}/${PAGES[p]}`);
    out.push([to, html]);
    n++;
  }
}

// 4b. V2 404 page (optional: only when labs/v2/404/index.html exists and was built).
// It replaces the React-rendered 404 body at /en/404/ and /fr/404/ (what nginx serves with a
// real 404 status) and dist/client/404.html (English, the generic static-host fallback).
// A 404 must never be indexed and has no canonical URL of its own, so those tags are
// stripped whatever the V2 build emitted, and a noindex robots meta is guaranteed.
function as404(html) {
  html = html
    .replace(/<link rel="canonical"[^>]*>\n?/gi, "")
    .replace(/<link rel="alternate" hreflang="[^"]*"[^>]*>\n?/gi, "")
    .replace(/<meta property="og:url"[^>]*>\n?/gi, "")
    .replace(/<meta name="robots"[^>]*>\n?/gi, "");
  return html.replace(/<head>|<head [^>]*>/i, (m) => `${m}\n<meta name="robots" content="noindex" />`);
}
let n404 = 0;
const has404Source = fs.existsSync(path.join(LAB, "404/index.html"));
for (const loc of ["en", "fr"]) {
  const from = path.join(SRC, loc === "fr" ? "fr" : "", "404", "index.html");
  if (!fs.existsSync(from)) {
    // a source page that did not make it into the build is a wiring mistake, not an optional case
    if (has404Source) throw new Error(`labs/v2/404/index.html exists but the build has no ${path.relative(ROOT, from)} (check the Vite inputs and i18n/build_fr.py)`);
    continue;
  }
  const html = as404(rewrite(fs.readFileSync(from, "utf8"), loc));
  if (/<link rel="canonical"/i.test(html) || !/<meta name="robots" content="noindex/i.test(html)) problems.push(`/${loc}/404: must be noindex with no canonical`);
  assertShippable(html, `/${loc}/404`);
  out.push([path.join(WEB, loc, "404", "index.html"), html]);
  if (loc === "en") out.push([path.join(WEB, "404.html"), html]);
  n404++;
}
if (!n404) log("no V2 404 page (labs/v2/404/index.html), keeping the React 404.");

if (problems.length) {
  console.error("[integrate-v2] refusing to integrate, nothing was written:\n  - " + problems.join("\n  - "));
  process.exit(1);
}
for (const [to, html] of out) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, html);
}

// 5. assets and media (never robots.txt / sitemap.xml / page HTML)
const SKIP = new Set(["robots.txt", "sitemap.xml", "index.html", "fr", "404", ...v2Paths.filter(Boolean).map((p) => p.split("/")[0])]);
function copyDir(a, b) {
  fs.mkdirSync(b, { recursive: true });
  for (const e of fs.readdirSync(a, { withFileTypes: true })) {
    const s = path.join(a, e.name), d = path.join(b, e.name);
    if (e.isDirectory()) copyDir(s, d); else fs.copyFileSync(s, d);
  }
}
for (const e of fs.readdirSync(SRC, { withFileTypes: true })) {
  if (SKIP.has(e.name)) continue;
  const s = path.join(SRC, e.name), d = path.join(WEB, e.name);
  if (e.isDirectory()) copyDir(s, d); else fs.copyFileSync(s, d);
}
log(`${n} pages${n404 ? ` and the 404 page (${n404} locales + 404.html)` : ""} placed under ${path.relative(ROOT, WEB)}/{en,fr}, assets copied.`);
