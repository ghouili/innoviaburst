import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { sitemapRoutes, siteUrl } from "./site-content.mjs";

const outPath = path.resolve(process.cwd(), "public", "sitemap.xml");

// lastmod = the date the page's source last changed in git. File mtimes are useless here: a fresh checkout
// (CI, a new worktree) stamps every file with today's date, which tells search engines everything changed.
const resolveLastmod = (sourcePath, fallback) => {
  try {
    const date = execFileSync("git", ["log", "-1", "--format=%cs", "--", sourcePath], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  } catch {
    // not a git checkout: fall through to the file's mtime
  }
  try {
    return fs.statSync(path.resolve(process.cwd(), sourcePath)).mtime.toISOString().split("T")[0];
  } catch (error) {
    console.warn(`[sitemap] Unable to date ${sourcePath}: ${error.message}`);
    return fallback;
  }
};

const today = new Date().toISOString().split("T")[0];
const seen = new Set();

const routes = sitemapRoutes().filter((route) => {
  if (seen.has(route.loc)) return false;
  seen.add(route.loc);
  return true;
});

const base = siteUrl.replace(/\/$/, "");

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes
  .map((route) => {
    const loc = `${base}${route.loc}`;
    const lastmod = resolveLastmod(route.source, today);
    const changefreq = route.changefreq || "monthly";
    const priority = route.priority ?? (route.loc.endsWith("/") ? 1 : 0.8);
    return `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority.toFixed(2)}</priority>\n  </url>`;
  })
  .join("\n")}
</urlset>`;

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, xml, "utf8");
console.log(`Sitemap written to ${outPath} with ${routes.length} routes.`);
