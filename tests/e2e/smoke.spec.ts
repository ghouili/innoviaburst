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
  for (const p of ["/en/this-does-not-exist/", "/fr/nope/", "/en/work/"]) expect((await request.get(p)).status(), p).toBe(404);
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
