import { test, expect } from "@playwright/test";
import { context } from "./helpers";

// V2.2 service pages: agency partnerships, technical audit, automation & integration hub.
// Each URL must ship a clean SEO head and no unapproved commercial content: no draft markers,
// no prices or currency amounts. The Fractional CTO link (walidghouili.com) lives on the audit page only.

const SITE = "https://innoviaburst.com";
const PAGES: { slug: string; goal: string; walid: boolean }[] = [
  { slug: "partners", goal: "other", walid: false },
  { slug: "technical-audit", goal: "consulting", walid: true },
  { slug: "automation-integration", goal: "integrate", walid: false },
];
const AMOUNT = /€|EUR|TND|\$\d/;
// Rendered text: CSS uppercase turns French words such as "longueur" into LONGUEUR, so match whole words there.
const AMOUNT_TEXT = /€|\bEUR\b|\bTND\b|\$\d/;

for (const loc of ["en", "fr"] as const) {
  for (const { slug, goal, walid } of PAGES) {
    const url = `/${loc}/${slug}`;

    test(`commercial ${url}: 200, one h1, self canonical, hreflang, no markers or amounts`, async ({ browser, request }) => {
      // Server response (pre-rendered HTML, before any script runs)
      const res = await request.get(url);
      expect(res.status(), url).toBe(200);
      const html = await res.text();
      expect(html, `${url} draft marker`).not.toContain("[NEEDS");
      expect(html, `${url} price marker`).not.toContain("[PRICE");
      expect(html, `${url} amount in HTML`).not.toMatch(AMOUNT);

      // Hydrated page
      const page = await (await context(browser)).newPage();
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const nav = await page.goto(url);
      expect(nav!.status(), url).toBe(200);
      await expect(page.locator("h1"), url).toHaveCount(1);
      expect(await page.locator("html").getAttribute("lang")).toBe(loc);

      const canonical = page.locator("link[rel=canonical]");
      await expect(canonical).toHaveCount(1);
      expect(await canonical.getAttribute("href")).toBe(`${SITE}${url}`);
      for (const l of ["en", "fr"]) {
        const alt = page.locator(`link[rel=alternate][hreflang=${l}]`);
        await expect(alt, `${url} hreflang ${l}`).toHaveCount(1);
        expect(await alt.getAttribute("href")).toBe(`${SITE}/${l}/${slug}`);
      }

      const title = await page.title();
      expect(title.length, `${url} title length`).toBeLessThanOrEqual(60);
      const description = (await page.locator("meta[name=description]").getAttribute("content")) ?? "";
      expect(description.length, `${url} description length`).toBeGreaterThan(50);
      expect(description.length, `${url} description length`).toBeLessThanOrEqual(155);

      const text = await page.locator("body").innerText();
      expect(text).not.toContain("[NEEDS");
      expect(text).not.toContain("[PRICE");
      expect(text, `${url} amount in text`).not.toMatch(AMOUNT_TEXT);

      // The one primary action goes to the existing contact form with a goal it understands
      await expect(page.locator(`main a[href="/${loc}/contact?goal=${goal}"]`).first()).toBeVisible();

      const walidLinks = page.locator('a[href^="https://walidghouili.com"]');
      if (walid) {
        await expect(walidLinks).toHaveCount(1);
        expect(await walidLinks.getAttribute("rel")).toContain("noopener");
      } else {
        await expect(walidLinks).toHaveCount(0);
      }

      // FAQPage JSON-LD, like the existing offer pages
      const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).join("\n");
      expect(ld).toContain('"FAQPage"');
      expect(ld).not.toMatch(AMOUNT);

      expect(errors).toEqual([]);
    });
  }
}
