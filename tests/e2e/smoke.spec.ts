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
