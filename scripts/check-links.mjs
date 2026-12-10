#!/usr/bin/env node
/**
 * Link, pathway and CTA check against a running server (default: the preview server, which mirrors nginx).
 *
 *   node scripts/check-links.mjs [base-url]          e.g. http://localhost:5055
 *
 * For every pre-rendered page in dist/client, every internal <a href> is requested (redirects followed, the final
 * status must be 200), every #anchor must exist on the target page, and every contact ?goal= must be one of the
 * intents the contact form offers. External links are listed, not requested. Exit code 1 on any problem.
 * Writes docs/v2.1/evidence/checks/links.json.
 */
import fs from "node:fs";
import path from "node:path";

const BASE = (process.argv[2] || "http://localhost:5055").replace(/\/$/, "");
const WEB = path.resolve("dist/client");
const pages = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) { if (!/^(assets|models|tex|fonts|posters|renders|brand|og)$/.test(f)) walk(p); }
    else if (f === "index.html") pages.push("/" + path.relative(WEB, path.dirname(p)).split(path.sep).join("/") + "/");
  }
})(WEB);

const cache = new Map();
async function get(url) {
  if (cache.has(url)) return cache.get(url);
  let u = url, hops = 0, res;
  for (;;) {
    res = await fetch(BASE + u, { redirect: "manual" });
    if (res.status >= 300 && res.status < 400 && hops++ < 5) { u = new URL(res.headers.get("location"), BASE + u).pathname; continue; }
    break;
  }
  const html = res.status === 200 && /html/.test(res.headers.get("content-type") || "") ? await res.text() : "";
  const out = { status: res.status, final: u, hops, ids: new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])), html };
  cache.set(url, out);
  return out;
}

const problems = [], external = new Map(), ctas = [];
let checked = 0;
for (const page of pages.sort()) {
  const src = await get(page);
  if (src.status !== 200) { problems.push(`${page}: page itself returns ${src.status}`); continue; }
  const goals = new Set();
  for (const m of src.html.matchAll(/<a\b[^>]*\shref="([^"]+)"/g)) {
    const href = m[1].replace(/&amp;/g, "&");
    if (/^(mailto:|tel:|javascript:)/.test(href)) continue;
    if (/^https?:\/\//.test(href)) { if (!href.startsWith("https://innoviaburst.com")) { external.set(href, (external.get(href) || 0) + 1); continue; } }
    const abs = new URL(href, BASE + page);
    const target = abs.pathname + abs.search, hash = decodeURIComponent(abs.hash.slice(1));
    checked++;
    const t = abs.pathname === page && !abs.search ? src : await get(target);
    if (t.status !== 200) { problems.push(`${page} -> ${href}: ${t.status}`); continue; }
    if (hash && !t.ids.has(hash)) problems.push(`${page} -> ${href}: no #${hash} on ${t.final}`);
    const goal = abs.searchParams.get("goal");
    if (goal && /\/contact\/?$/.test(abs.pathname)) {
      const keys = new Set([...t.html.matchAll(/data-key="([^"]+)"/g)].map((k) => k[1]));
      if (!keys.has(goal)) problems.push(`${page} -> ${href}: contact has no intent "${goal}"`);
      goals.add(goal);
    }
  }
  if (goals.size) ctas.push(`${page}: ${[...goals].join(", ")}`);
}

const report = { base: BASE, pages: pages.length, internalLinksChecked: checked, problems, contactIntentLinks: ctas, external: Object.fromEntries([...external].sort()) };
fs.mkdirSync("docs/v2.1/evidence/checks", { recursive: true });
fs.writeFileSync("docs/v2.1/evidence/checks/links.json", JSON.stringify(report, null, 2) + "\n");
console.log(`pages ${pages.length} · internal links checked ${checked} · problems ${problems.length} · external links ${external.size}`);
for (const p of problems.slice(0, 40)) console.log("  ✗", p);
for (const c of ctas) console.log("  CTA", c);
process.exit(problems.length ? 1 : 0);
