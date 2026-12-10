// node --test scripts/indexnow.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { content, changedUrls, findKey } from "./indexnow.mjs";

const page = (h1, bundle = "AbCdEf12", css = "XyZ98765", state = "1") =>
  `<html><head><title>${h1}</title><link rel="modulepreload" href="/assets/chunks/chunk-${bundle}.js"><link rel="stylesheet" href="/assets/index-${css}.css"></head>` +
  `<body><h1>${h1}</h1><img src="/assets/static/logo.TxhaCANC.webp"><script type="module" src="/assets/entry-${bundle}.js"></script><script>window.__ctx={s:${state}}</script></body></html>`;

test("a JS/CSS-only change (new bundle hashes) is not a content change; a text change is", () => {
  assert.equal(content(page("Hi")), content(page("Hi", "QQQQQQQQ", "ZZZZZZZZ", "2")));
  assert.notEqual(content(page("Hi")), content(page("Hello")));
});

test("changedUrls: changed text, new and removed pages only; nothing on a first deploy", () => {
  const root = mkdtempSync(path.join(tmpdir(), "ixn-"));
  const site = (name, pages) => {
    const d = path.join(root, name);
    for (const [p, html] of Object.entries(pages)) { mkdirSync(path.join(d, p), { recursive: true }); writeFileSync(path.join(d, p, "index.html"), html); }
    writeFileSync(path.join(d, "sitemap.xml"), Object.keys(pages).map((p) => `<loc>https://innoviaburst.com/${p}</loc>`).join(""));
    return d;
  };
  const prev = site("prev", { "en/a": page("A"), "en/b": page("B"), "en/gone": page("G") });
  const live = site("live", { "en/a": page("A", "NEWHASH1", "NEWHASH2"), "en/b": page("B changed"), "en/new": page("N") });
  const r = changedUrls(prev, live);
  assert.deepEqual(r.changed, ["https://innoviaburst.com/en/b", "https://innoviaburst.com/en/new"]);
  assert.deepEqual(r.removed, ["https://innoviaburst.com/en/gone"]);
  assert.ok(changedUrls(path.join(root, "missing"), live).skipped);
  writeFileSync(path.join(live, "0123456789abcdef0123456789abcdef.txt"), "0123456789abcdef0123456789abcdef");
  assert.equal(findKey(live), "0123456789abcdef0123456789abcdef");
});
