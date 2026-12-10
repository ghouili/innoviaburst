#!/usr/bin/env node
/**
 * IndexNow on deploy (V2.1.1): tell Bing / Yandex / Seznam / Naver (via api.indexnow.org) about the pages that
 * GENUINELY changed in this deploy, and nothing else.
 *   node scripts/indexnow.mjs --prev <old web root> --live <new web root> [--site https://innoviaburst.com] [--dry-run]
 * - changed  = a sitemap URL whose built HTML differs from the previous build, or is new;
 * - removed  = a URL in the previous sitemap that is not in the new one (now a 301 or a 404);
 * - no previous build (first deploy) -> nothing is sent; nothing changed -> nothing is sent.
 * The key is public by design: the file /<key>.txt (public/) whose content is its own name. No secret is involved.
 * It never fails a deploy: every error is logged and the exit code is always 0.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const PREV = arg("--prev"), LIVE = arg("--live"), SITE = (arg("--site") || "https://innoviaburst.com").replace(/\/$/, "");
const DRY = process.argv.includes("--dry-run");
const log = (m) => console.log(`[indexnow] ${m}`);

const urls = (root) => {
  try { return [...readFileSync(path.join(root, "sitemap.xml"), "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim()); }
  catch { return null; }
};
const fileFor = (root, url) => {
  const p = new URL(url).pathname;
  for (const c of [path.join(root, p, "index.html"), path.join(root, `${p.replace(/\/$/, "")}.html`)]) if (existsSync(c)) return c;
  return null;
};
/**
 * What a reader or a crawler sees, not how it is bundled: scripts and modulepreload/stylesheet links are dropped and
 * content-hashed asset names are normalized, so a JS/CSS-only change (new bundle hashes in every page) is NOT
 * reported as 38 changed pages.
 */
export const content = (html) => html
  .replace(/<script\b[\s\S]*?<\/script>/gi, "")
  .replace(/<link\b[^>]*rel=["'](?:modulepreload|stylesheet|preload)["'][^>]*>/gi, "")
  .replace(/(\/assets\/[\w/.-]*?)[-.][A-Za-z0-9_-]{8,}(\.[a-z0-9]+)/g, "$1$2")
  .replace(/\s+/g, " ");
const hash = (f) => (f ? createHash("sha256").update(content(readFileSync(f, "utf8"))).digest("hex") : null);

export function changedUrls(prevRoot, liveRoot) {
  const now = urls(liveRoot), before = urls(prevRoot);
  if (!now) return { error: "no sitemap in the new build" };
  if (!before) return { skipped: "no previous build to compare with (first deploy): nothing sent" };
  const changed = now.filter((u) => hash(fileFor(liveRoot, u)) !== hash(fileFor(prevRoot, u)));
  const removed = before.filter((u) => !now.includes(u));
  return { changed, removed };
}

export function findKey(root) {
  for (const f of readdirSync(root)) {
    const m = /^([a-f0-9]{32})\.txt$/.exec(f);
    if (m && readFileSync(path.join(root, f), "utf8").trim() === m[1]) return m[1];
  }
  return null;
}

async function main() {
  try {
    if (!PREV || !LIVE) return log("usage: --prev <dir> --live <dir>");
    const r = changedUrls(PREV, LIVE);
    if (r.error || r.skipped) return log(r.error || r.skipped);
    const list = [...r.changed, ...r.removed].filter((u) => u.startsWith(SITE + "/"));
    log(`${r.changed.length} changed, ${r.removed.length} removed`);
    if (!list.length) return log("nothing to submit");
    const key = findKey(LIVE);
    if (!key) return log("no key file (/<32 hex>.txt containing its own name) in the build: nothing sent");
    for (const u of list) log(`  ${u}`);
    if (DRY) return log("dry run: not sent");
    const body = { host: new URL(SITE).host, key, keyLocation: `${SITE}/${key}.txt`, urlList: list.slice(0, 10000) };
    const res = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000),
    });
    // 200 OK, 202 Accepted (key validation pending); 400/403/422/429 are reported, never fatal
    log(`submitted ${list.length} URL(s): HTTP ${res.status}${res.ok ? "" : ` ${(await res.text()).slice(0, 200)}`}`);
  } catch (e) {
    log(`not submitted (${e?.message || e}); the deploy is unaffected`);
  }
}

if (process.argv[1] && process.argv[1].endsWith("indexnow.mjs")) await main();
