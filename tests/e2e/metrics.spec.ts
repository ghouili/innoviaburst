import { test, expect } from "@playwright/test";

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
