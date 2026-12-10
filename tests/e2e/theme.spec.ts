import { test, expect } from "@playwright/test";
import { context } from "./helpers";

// One dark/light experience across the V2 pages and the React pages.
const THEME_COLOR = { dark: "#101114", light: "#f3f1eb" } as const;

for (const t of ["dark", "light"] as const) {
  test(`THM-1/2 React pages declare color-scheme and theme-color, and the toggle reports its state (${t})`, async ({ browser }) => {
    const ctx = await context(browser, { theme: t });
    const page = await ctx.newPage();
    await page.goto("/en/ai-ops-sprint/");
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe(t);
    await expect(page.locator("meta[name=theme-color]")).toHaveAttribute("content", THEME_COLOR[t]);
    const toggle = page.locator("header button[aria-pressed]").first();
    await expect(toggle).toHaveAttribute("aria-pressed", String(t === "light"));
    await toggle.click();
    const other = t === "dark" ? "light" : "dark";
    await expect(page.locator("meta[name=theme-color]")).toHaveAttribute("content", THEME_COLOR[other]);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe(other);
  });

  test(`THM-4 V2 pages use the saved theme for theme-color before any bundle runs (${t})`, async ({ browser }) => {
    const ctx = await context(browser, { theme: t });
    await ctx.route("**/assets/v2/**/*.js", (r) => r.abort());
    const page = await ctx.newPage();
    await page.goto("/en/about/");
    await expect(page.locator("meta[name=theme-color]")).toHaveAttribute("content", THEME_COLOR[t]);
  });
}

test("THM-5 V2 and React pages resolve the same theme from the OS preference", async ({ browser }) => {
  for (const scheme of ["light", "dark"] as const) {
    const ctx = await browser.newContext({ colorScheme: scheme });
    const page = await ctx.newPage();
    await page.goto("/en/about/");
    const v2 = await page.evaluate(() => document.documentElement.dataset.theme);
    await page.goto("/en/ai-ops-sprint/");
    const react = await page.evaluate(() => document.documentElement.dataset.theme);
    expect([v2, react]).toEqual([scheme, scheme]);
    await ctx.close();
  }
});
