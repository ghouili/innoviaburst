import { test, expect } from "@playwright/test";
import { context, V2_PAGES } from "./helpers";

// Routes, SEO head and runtime errors: nothing that worked in production may regress.

for (const loc of ["en", "fr"]) {
  test(`smoke ${loc}: V2 and key React pages load cleanly with SEO head intact`, async ({ browser }) => {
    const page = await (await context(browser)).newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    for (const p of [...V2_PAGES, "/ai-ops-sprint/", "/automation-build/", "/mvp-launch/", "/training/", "/privacy/"]) {
      const res = await page.goto(`/${loc}${p}`);
      expect(res!.status(), `${loc}${p}`).toBe(200);
      await expect(page.locator("h1"), `${loc}${p}`).toHaveCount(1);
      expect(await page.locator("html").getAttribute("lang"), `${loc}${p}`).toBe(loc);
      await expect(page.locator('link[rel=canonical]'), `${loc}${p}`).toHaveCount(1);
      await expect(page.locator('link[rel=alternate][hreflang=fr]'), `${loc}${p}`).toHaveCount(1);
      await expect(page.locator('meta[name=description]'), `${loc}${p}`).toHaveCount(1);
    }
    expect(errors).toEqual([]);
  });
}

test("smoke: unknown pages return a real 404", async ({ request }) => {
  // /en/work/ was here: since V2.1.1 it is a 301 to /en/works (see the SEO test below), no longer a 404
  for (const p of ["/en/this-does-not-exist/", "/fr/nope/", "/en/this-does-not-exist", "/wp-login.php"]) expect((await request.get(p)).status(), p).toBe(404);
});

test("IDM: nginx serves every /models/ file as model/gltf-binary, cached for a week", async () => {
  const fs = await import("node:fs");
  const conf = fs.readFileSync("nginx.prod.conf", "utf8");
  const block = conf.match(/location \^~ \/models\/ \{[\s\S]*?\n {4}\}/)?.[0] || "";
  expect(block).toContain("default_type model/gltf-binary;");
  expect(block).toMatch(/types \{\s*\}/);
  expect(block).toContain('Cache-Control "public, max-age=604800"');
});

test("contact: one public address, contact@innoviaburst.com, on V2 and React pages in both languages", async ({ request }) => {
  for (const p of ["/en/", "/fr/", "/en/contact/", "/fr/contact/", "/en/about/", "/en/trust/", "/fr/ai-ops-sprint/"]) {
    const html = await (await request.get(p)).text();
    expect(html, p).not.toMatch(/hello@innoviaburst\.com/);
    expect(html, p).toContain("contact@innoviaburst.com");
  }
});


test("SEO: one URL form, real redirects (no chains), legacy URLs keep their meaning", async ({ request }) => {
  const r = async (p: string) => { const res = await request.get(p, { maxRedirects: 0 }); return `${res.status()} ${res.headers()["location"] ?? ""}`.trim(); };
  expect(await r("/en/capabilities")).toBe("200");
  expect(await r("/en/capabilities/")).toBe("301 /en/capabilities");
  expect(await r("/fr/contact/?goal=web")).toBe("301 /fr/contact?goal=web");
  expect(await r("/en")).toBe("301 /en/");
  expect(await r("/fr")).toBe("301 /fr/");
  expect(await r("/about")).toBe("301 /en/about");
  expect(await r("/about/")).toBe("301 /en/about");
  expect(await r("/en/work")).toBe("301 /en/works");
  expect(await r("/en/work/")).toBe("301 /en/works");
  expect(await r("/en/does-not-exist")).toBe("404");
});

test("SEO: the server script redirects exactly the site's legacy URL map", async () => {
  const fs = await import("node:fs");
  const { legacyRedirects } = await import("../../scripts/site-content.mjs");
  const script = fs.readFileSync("scripts/server/apply-nginx-v2.1.sh", "utf8");
  const block = script.slice(script.indexOf("LEGACY = {"), script.indexOf("}", script.indexOf("LEGACY = {")) + 1);
  const pairs = Object.fromEntries([...block.matchAll(/"([^"]+)":\s*"([^"]+)"/g)].map((m) => [m[1], m[2]]));
  expect(pairs).toEqual(legacyRedirects());
});

test("BRAND: the A1 logo everywhere, from the approved vectors, themed, no duplicate ids", async ({ page, request }) => {
  const { lockupSvg } = await import("../../scripts/brand/logo.mjs");
  const fs = await import("node:fs");
  const json = JSON.parse(fs.readFileSync("src/components/layout/brand-logo.json", "utf8"));
  const expected = [...lockupSvg().matchAll(/ d="([^"]+)"/g)].map((m) => m[1]);
  expect(json.lockup.paths.map((p: { d: string }) => p.d), "React copy is generated from the same source").toEqual(expected);
  for (const p of ["/en/capabilities", "/fr/contact", "/en/privacy"]) {
    const html = await (await request.get(p)).text();
    expect(html, p).not.toContain("M53.45 33.44"); // the old six-ray mark
    expect(html, p).not.toMatch(/innovia<b>BURST|id="Blade-/);
  }
  for (const theme of ["dark", "light"] as const) {
    await page.addInitScript((t) => { try { localStorage.setItem("ib-theme", t); } catch { /* storage blocked: the default theme applies */ } }, theme);
    for (const p of ["/en/capabilities", "/en/privacy"]) {
      await page.goto(p);
      const logo = page.locator("header svg").filter({ has: page.locator('path[fill="#ff5733"]') }).first();
      await expect(logo).toBeVisible();
      const neutral = await logo.locator('path[fill="currentColor"]').first().evaluate((n) => getComputedStyle(n).fill);
      expect(neutral, `${p} ${theme}`).toBe(theme === "dark" ? "rgb(244, 242, 237)" : "rgb(17, 18, 20)");
      expect((await logo.boundingBox())!.height).toBeCloseTo(32, 0);
    }
  }
});

test("ROBOTS: search and answer engines allowed, training crawlers disallowed", async ({ request }) => {
  const txt = await (await request.get("/robots.txt")).text();
  // group -> rule, per RFC 9309 (consecutive User-agent lines share the rules that follow)
  const rule: Record<string, string> = {};
  let agents: string[] = [], inRules = false;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim(); if (!line) continue;
    const [k, ...v] = line.split(":"); const val = v.join(":").trim(); const key = k.trim().toLowerCase();
    if (key === "user-agent") { if (inRules) { agents = []; inRules = false; } agents.push(val.toLowerCase()); }
    else if (key === "allow" || key === "disallow") { inRules = true; for (const a of agents) rule[a] ??= `${key} ${val}`; }
  }
  for (const a of ["googlebot", "bingbot", "applebot", "oai-searchbot", "chatgpt-user", "claude-searchbot", "claude-user", "perplexitybot", "perplexity-user", "*"]) expect(rule[a], a).toBe("allow /");
  for (const a of ["gptbot", "claudebot", "google-extended", "applebot-extended", "ccbot", "bytespider", "meta-externalagent"]) expect(rule[a], a).toBe("disallow /");
  expect(txt).not.toMatch(/Claude-Web/i);
  expect(txt).toMatch(/^Sitemap: https:\/\/innoviaburst\.com\/sitemap\.xml$/m);
});

test("BING: the Webmaster Tools ownership tag stays on the root and both home pages", async ({ request }) => {
  for (const p of ["/", "/en/", "/fr/"]) {
    const html = await (await request.get(p)).text();
    expect(html, p).toContain('<meta name="msvalidate.01" content="B3F0C5E6EE421322C86BC1DD6FC7772A"');
  }
});

test("METRICS: React pages send a page view and email-link clicks, without personal data", async ({ browser }) => {
  const ctx = await browser.newContext();
  await ctx.addInitScript(() => { try { localStorage.setItem("innoviaburst_cookie_consent", JSON.stringify({ preferences: { necessary: true, analytics: false, marketing: false, functional: false }, timestamp: new Date().toISOString(), version: "1.0" })); } catch { /* storage blocked */ } });
  const hits: string[] = [];
  await ctx.route("**/hit?*", (r) => { hits.push(r.request().url()); return r.fulfill({ status: 204 }); });
  await ctx.route(/^mailto:/, (r) => r.abort());
  const page = await ctx.newPage();
  await page.goto("/fr/privacy");
  await expect.poll(() => hits.length).toBeGreaterThan(0);
  expect(Object.fromEntries(new URL(hits[0]).searchParams)).toMatchObject({ e: "pageview", l: "fr", s: "direct" });
  const mail = page.locator("a[href^='mailto:']").first();
  if (await mail.count()) {
    await mail.evaluate((a) => a.addEventListener("click", (e) => e.preventDefault()));
    await mail.click();
    await expect.poll(() => hits.some((h) => new URL(h).searchParams.get("e") === "email_click")).toBe(true);
  }
  for (const u of hits) expect(decodeURIComponent(u)).not.toMatch(/@/);
  await ctx.close();
});
