// Local production-parity static server for Phase 1 verification.
// Mirrors nginx.prod.conf behavior so HTTP status codes (301 / 200 / 404) can
// be checked locally: applies the canonical legacyRedirects() map, serves the
// Vike pre-rendered files from dist/client, and returns a REAL 404 (with the
// /en/404 or /fr/404 page) for anything that wasn't pre-rendered.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { legacyRedirects, negotiateLocale } from "./site-content.mjs";

// Parse a Cookie header into a plain object.
const parseCookies = (header = "") =>
  Object.fromEntries(
    header
      .split(";")
      .map((c) => c.trim().split("="))
      .filter((p) => p[0])
      .map(([k, ...v]) => [k, decodeURIComponent(v.join("="))]),
  );

// gzip text assets (parity with nginx.prod.conf `gzip on`) so local Lighthouse
// measures representative transfer sizes, not raw bytes.
const COMPRESSIBLE = new Set([".html", ".js", ".css", ".json", ".xml", ".svg", ".txt", ".webmanifest"]);

const ROOT = path.resolve(process.cwd(), "dist", "client");
const PORT = Number(process.env.PREVIEW_PORT || 5055);
const REDIRECTS = legacyRedirects();

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".jpeg": "image/jpeg",
  ".webmanifest": "application/manifest+json",
  ".glb": "model/gltf-binary",
};

const send = (res, status, body, type = "text/html; charset=utf-8") => {
  res.writeHead(status, { "Content-Type": type });
  res.end(body);
};

const tryFile = (urlPath) => {
  // try_files $uri $uri/index.html
  const candidates = [];
  const rel = decodeURIComponent(urlPath).replace(/^\/+/, "");
  if (rel && !rel.endsWith("/")) candidates.push(path.join(ROOT, rel));
  candidates.push(path.join(ROOT, rel, "index.html"));
  for (const c of candidates) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  }
  return null;
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];

  // 0) site root -> locale negotiation (302, mirrors nginx.prod.conf `location = /`)
  if (urlPath === "/") {
    const cookies = parseCookies(req.headers.cookie || "");
    const loc = negotiateLocale(req.headers["accept-language"] || "", cookies.locale || "");
    const qs = (req.url || "").includes("?") ? "?" + req.url.split("?").slice(1).join("?") : "";
    res.writeHead(302, {
      Location: `/${loc}/${qs}`,
      Vary: "Accept-Language, Cookie",
      "Cache-Control": "no-cache, no-store, must-revalidate",
    });
    res.end();
    return;
  }

  // 0) lead beacons: nginx logs them and answers 204 (nginx.prod.conf, locations /lead-ok and /lead-fail)
  if (urlPath === "/lead-ok" || urlPath === "/lead-fail" || urlPath === "/hit") {
    res.writeHead(204, { "Cache-Control": "no-store" });
    res.end();
    return;
  }

  // 1) exact-match 301 redirects (locale migration), with or without a final slash, plus the old Work index
  //    directories; then ONE URL form: /en and /fr keep their slash, every other page has none
  //    (mirrors the "innoviaburst v2.1.1 seo" region of scripts/server/apply-nginx-v2.1.sh)
  const legacy = REDIRECTS[urlPath] ?? REDIRECTS[urlPath.replace(/\/$/, "")] ?? { "/en/work": "/en/works", "/fr/work": "/fr/works" }[urlPath.replace(/\/$/, "")];
  const qs = (req.url || "").includes("?") ? (req.url || "").slice((req.url || "").indexOf("?")) : "";
  const to = legacy ?? (urlPath === "/en" || urlPath === "/fr" ? `${urlPath}/${qs}` : /^\/(en|fr)\/.+\/$/.test(urlPath) ? urlPath.replace(/\/$/, "") + qs : null);
  if (to) {
    res.writeHead(301, { Location: to });
    res.end();
    return;
  }

  // 2) serve pre-rendered file / directory index (gzip text like nginx)
  const file = tryFile(urlPath);
  if (file) {
    const ext = path.extname(file);
    let body = fs.readFileSync(file);
    // /models/ mirrors nginx: every model is model/gltf-binary, whatever its name (IDM, see nginx.prod.conf)
    const headers = { "Content-Type": urlPath.startsWith("/models/") ? "model/gltf-binary" : MIME[ext] || "application/octet-stream" };
    if (COMPRESSIBLE.has(ext) && /\bgzip\b/.test(req.headers["accept-encoding"] || "")) {
      body = zlib.gzipSync(body, { level: 6 });
      headers["Content-Encoding"] = "gzip";
      headers["Vary"] = "Accept-Encoding";
    }
    res.writeHead(200, headers);
    res.end(body);
    return;
  }

  // 3) real 404 with the pre-rendered 404 page: French under /fr/, English otherwise
  //    (matches `map $uri $ib_404` + `error_page 404 $ib_404` in nginx.prod.conf)
  const notFound = path.join(ROOT, /^\/fr(\/|$)/.test(urlPath) ? "fr" : "en", "404", "index.html");
  const body = fs.existsSync(notFound) ? fs.readFileSync(notFound) : "Not Found";
  send(res, 404, body);
});

server.listen(PORT, () => {
  console.log(`[preview] serving ${ROOT} at http://localhost:${PORT}`);
});
