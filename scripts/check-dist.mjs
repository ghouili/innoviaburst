#!/usr/bin/env node
/**
 * Last gate before a build is allowed to go live. Scans the built web root and exits 1 on:
 *
 *   1. leftover placeholder wording anywhere in the shipped text files
 *      ("V2 prototype", "Prototype V2", "being wired up", "PROOF PLACEHOLDER", "Your logo");
 *   2. HTML documents with no <title>, or an empty one;
 *   3. internal href / src / srcset / poster URLs that resolve to nothing in the web root.
 *      A URL resolves like nginx.prod.conf serves it: exact file, then <dir>/index.html, then
 *      the flat-route 301 map (legacyRedirects() in scripts/site-content.mjs, target checked
 *      too), and "/" itself (302 locale negotiation, needs /en/ and /fr/);
 *   4. a flat 301 list in nginx.prod.conf that differs from legacyRedirects() (only when
 *      nginx.prod.conf sits next to the scripts folder).
 *
 * Usage:
 *   node scripts/check-dist.mjs                 checks dist/client (or dist)
 *   node scripts/check-dist.mjs path/to/webroot checks another folder (deploy.sh checks the
 *                                               staged build before the swap)
 *   CHECK_DIST_VERBOSE=1                        list every finding (default: first 40 per check)
 *
 * Suggested package.json line (not added here):  "check:dist": "node scripts/check-dist.mjs"
 * No dependencies, no network. Read-only.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { legacyRedirects, siteUrl, LOCALES } from "./site-content.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "..");
const arg = process.argv[2];
const WEB = arg
  ? path.resolve(arg)
  : fs.existsSync(path.join(REPO, "dist/client")) ? path.join(REPO, "dist/client") : path.join(REPO, "dist");
const VERBOSE = process.env.CHECK_DIST_VERBOSE === "1";
const LIMIT = 40;

if (!fs.existsSync(WEB) || !fs.statSync(WEB).isDirectory()) {
  console.error(`[check-dist] FAIL: web root not found: ${WEB}`);
  process.exit(1);
}

// ---------- file walk ----------
const TEXT_EXT = new Set([".html", ".js", ".mjs", ".css", ".json", ".txt", ".xml", ".webmanifest", ".svg"]);
const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else files.push(p);
  }
})(WEB);
const rel = (p) => path.relative(WEB, p).split(path.sep).join("/");
const htmlFiles = files.filter((f) => f.endsWith(".html"));

const results = []; // { name, findings: string[], warnings: string[] }
const check = (name) => { const r = { name, findings: [], warnings: [] }; results.push(r); return r; };

// ---------- 1. placeholder wording ----------
// Matched case-insensitively. "Your logo" is matched as a whole phrase with a word boundary
// so it cannot hit "your logos" or "your logotype" in real copy.
const BANNED = [
  ["V2 prototype", /V2 prototype/i],
  ["Prototype V2", /Prototype V2/i],
  ["being wired up", /being wired up/i],
  ["PROOF PLACEHOLDER", /PROOF PLACEHOLDER/i],
  ["Your logo", /\byour logo\b/i],
];
{
  const c = check("placeholder wording");
  for (const f of files) {
    if (!TEXT_EXT.has(path.extname(f))) continue;
    const text = fs.readFileSync(f, "utf8");
    for (const [label, re] of BANNED) {
      const m = text.match(re);
      if (!m) continue;
      const at = Math.max(0, m.index - 40);
      c.findings.push(`${rel(f)}: "${label}" near: ${text.slice(at, m.index + m[0].length + 40).replace(/\s+/g, " ").trim()}`);
    }
  }
}

// ---------- 2. titles ----------
{
  const c = check("<title> on every HTML document");
  for (const f of htmlFiles) {
    const html = fs.readFileSync(f, "utf8");
    const m = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
    if (!m) { c.findings.push(`${rel(f)}: no <title>`); continue; }
    if (m[1].trim()) continue;
    // The root 404.html from the Vike pre-render is a client-rendered error shell with an empty
    // title. No server rule serves it (nginx and the preview server use /en/404/ and /fr/404/),
    // and it is replaced by the V2 404 when that page exists. Reported, but it must not block
    // the IB_SKIP_V2 rollback build.
    if (rel(f) === "404.html" && /"is404":true/.test(html)) c.warnings.push("404.html: empty <title> (Vike error shell, not served by nginx)");
    else c.findings.push(`${rel(f)}: empty <title>`);
  }
}

// ---------- 3. internal links ----------
const REDIRECTS = legacyRedirects();
const SITE = siteUrl.replace(/\/$/, "");
const isFile = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };
/** Does this site-absolute path (no query, no hash) get a non-404 answer from nginx? */
function resolves(urlPath, depth = 0) {
  let p;
  try { p = decodeURIComponent(urlPath); } catch { return false; }
  if (p === "/") return LOCALES.every((l) => isFile(path.join(WEB, l, "index.html")));
  const clean = p.replace(/^\/+/, "");
  if (clean.split("/").includes("..")) return false;
  if (!clean.endsWith("/") && isFile(path.join(WEB, clean))) return true;
  if (isFile(path.join(WEB, clean, "index.html"))) return true;
  // flat legacy URL: exact-match 301 in nginx (no trailing-slash variant), target must exist
  if (depth === 0 && Object.prototype.hasOwnProperty.call(REDIRECTS, p)) return resolves(REDIRECTS[p], 1);
  return false;
}
/** URL a page is served at, used as the base for relative links. */
function servedAt(file) {
  const r = rel(file);
  if (!r.endsWith("index.html")) return "/" + r;
  const dir = r.slice(0, -"index.html".length); // "" | "en/" | "en/about/"
  // locale homes keep their slash (/en/), every other page is linked without one (/en/about)
  return "/" + (LOCALES.includes(dir.replace(/\/$/, "")) || dir === "" ? dir : dir.replace(/\/$/, ""));
}
{
  const c = check("internal href / src resolve");
  const ATTR = /\s(href|src|poster|srcset|imagesrcset)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
  let total = 0;
  const seenBad = new Map(); // target -> [pages]
  for (const f of htmlFiles) {
    // scripts, styles and comments can hold look-alike strings that are not links
    const html = fs.readFileSync(f, "utf8")
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, (m) => m.match(/^<script\b[^>]*>/i)[0] + "</script>")
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "");
    const base = new URL(servedAt(f), "http://x");
    let m;
    while ((m = ATTR.exec(html))) {
      const attr = m[1].toLowerCase();
      const raw = (m[2] ?? m[3] ?? "").replace(/&amp;/g, "&").trim();
      const urls = attr.endsWith("srcset") ? raw.split(",").map((s) => s.trim().split(/\s+/)[0]).filter(Boolean) : [raw];
      for (let u of urls) {
        if (!u || u.startsWith("#")) continue;
        if (u.startsWith(SITE + "/") || u === SITE) u = u.slice(SITE.length) || "/"; // own domain, absolute
        if (/^[a-z][a-z0-9+.-]*:/i.test(u) || u.startsWith("//")) continue; // external, mailto:, tel:, data:
        let target;
        try { target = new URL(u, base).pathname; } catch { continue; }
        total++;
        if (resolves(target)) continue;
        if (!seenBad.has(target)) seenBad.set(target, []);
        seenBad.get(target).push(rel(f));
      }
    }
  }
  for (const [target, pages] of seenBad) {
    const uniq = [...new Set(pages)];
    c.findings.push(`${target}  <- ${uniq.slice(0, 3).join(", ")}${uniq.length > 3 ? ` (+${uniq.length - 3} more pages)` : ""}`);
  }
  c.note = `${total} internal references in ${htmlFiles.length} HTML files`;
}

// ---------- 4. nginx flat 301 list == legacyRedirects() ----------
{
  const conf = path.join(REPO, "nginx.prod.conf");
  if (fs.existsSync(conf)) {
    const c = check("nginx flat 301 list matches site-content.mjs");
    const text = fs.readFileSync(conf, "utf8").replace(/^\s*#.*$/gm, "");
    const inNginx = {};
    for (const m of text.matchAll(/location\s*=\s*(\/\S*)\s*\{\s*return\s+301\s+(\S+?);\s*\}/g)) inNginx[m[1]] = m[2];
    for (const [from, to] of Object.entries(REDIRECTS)) {
      if (!(from in inNginx)) c.findings.push(`missing in nginx.prod.conf: ${from} -> ${to}`);
      else if (inNginx[from] !== to) c.findings.push(`differs: ${from} -> ${inNginx[from]} in nginx, ${to} in site-content.mjs`);
    }
    for (const from of Object.keys(inNginx)) if (!(from in REDIRECTS)) c.findings.push(`only in nginx.prod.conf: ${from} -> ${inNginx[from]}`);
    c.note = `${Object.keys(REDIRECTS).length} redirects`;
  }
}

// ---------- summary ----------
console.log(`[check-dist] ${WEB}`);
console.log(`[check-dist] ${files.length} files, ${htmlFiles.length} HTML documents`);
let failed = 0;
for (const r of results) {
  const ok = r.findings.length === 0;
  if (!ok) failed++;
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${r.name}${r.note ? ` (${r.note})` : ""}${ok ? "" : `: ${r.findings.length} problem${r.findings.length > 1 ? "s" : ""}`}`);
  const shown = VERBOSE ? r.findings : r.findings.slice(0, LIMIT);
  for (const f of shown) console.log(`        - ${f}`);
  if (shown.length < r.findings.length) console.log(`        ... ${r.findings.length - shown.length} more (CHECK_DIST_VERBOSE=1 to list all)`);
  for (const w of r.warnings) console.log(`        warning: ${w}`);
}
if (htmlFiles.length === 0) { console.log("  FAIL  no HTML documents at all"); failed++; }
console.log(failed ? `[check-dist] FAIL: ${failed} of ${results.length} checks failed.` : `[check-dist] PASS: ${results.length} checks.`);
process.exit(failed ? 1 : 0);
