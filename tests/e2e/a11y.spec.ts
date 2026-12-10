import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { context, stageReady, chapter, sleep, V2_PAGES } from "./helpers";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

for (const loc of ["en", "fr"]) {
  for (const theme of ["dark", "light"] as const) {
    test(`axe WCAG 2.2 AA: ${loc} ${theme}`, async ({ browser }) => {
      const ctx = await context(browser, { theme });
      const page = await ctx.newPage();
      for (const p of [...V2_PAGES, "/ai-ops-sprint/", "/training/"]) {
        await page.goto(`/${loc}${p}`);
        // contrast is judged on the settled page: reveal everything and stop fades mid-way
        await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important}" });
        await page.evaluate(() => document.querySelectorAll("[data-reveal]").forEach((e) => e.classList.add("in")));
        await sleep(300);
        const r = await new AxeBuilder({ page }).withTags(TAGS).analyze();
        expect(r.violations.map((v) => `${v.id} (${v.nodes.length})`), `${loc}${p}`).toEqual([]);
      }
    });
  }
}

test("A11Y-4 home: every element sits in a landmark and the footer is a contentinfo landmark", async ({ browser }) => {
  const page = await (await context(browser)).newPage();
  for (const loc of ["en", "fr"]) {
    await page.goto(`/${loc}/`);
    const r = await new AxeBuilder({ page }).withRules(["region", "landmark-one-main", "landmark-contentinfo-is-top-level"]).analyze();
    expect(r.violations.map((v) => v.id)).toEqual([]);
    await expect(page.locator("body > footer, footer:not(main footer)")).toHaveCount(1);
  }
});

test("RM-1 reduced motion: the page never moves by itself after the visitor stops scrolling", async ({ browser }) => {
  const ctx = await context(browser, { reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto("/en/");
  await page.waitForFunction(() => (window as any).__lab?.ready, null, { timeout: 60_000 });
  const y = await page.evaluate(() => { const y = document.getElementById("system")!.offsetTop - 270; scrollTo(0, y); return y; });
  await sleep(2000);
  expect(await page.evaluate(() => scrollY)).toBe(y);
});

test("RM-2 a visible control pauses all ambient motion, and the choice persists", async ({ browser }) => {
  // Test correction (documented in docs/v2.1/TEST_NOTES.md): under SwiftShader the stage drops to its "soft" tier
  // (no ambient motion at all), so the first version passed whether or not the toggle worked. Here ?q=low forces a
  // tier with idle motion and the frame-time guard is held off, so only the pause can stop the drawing.
  // Control run without the pause, same steps: 45 renders in 3 s.
  const ctx = await context(browser);
  const page = await ctx.newPage();
  await page.goto("/en/?q=low");
  await stageReady(page);
  // ?q=low is a forced tier, which the frame-time guard no longer steps down (CI run 48510324399 dropped to "soft",
  // which has no idle motion, before the test could hold the guard off); checked below
  await page.waitForLoadState("networkidle");
  const renders = () => page.evaluate(() => (window as any).__lab.stats().renders as number);
  // the "low" tier on a CI CPU renderer can take over a second per frame (run 48512971733): give it time to show
  // a frame of idle motion rather than assuming one lands within 1.5 s
  const a0 = await renders();
  await expect.poll(renders, { timeout: 15_000, message: "idle motion should be drawing before the pause" }).toBeGreaterThan(a0);
  // keyboard: the footer toggle is a real button
  const toggle = page.locator("button.motion-toggle").first();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  // back to the hero (the same place as the measurement before), let the move settle, then measure
  await page.evaluate(() => (window as any).__lab.goto(0));
  // late assets (textures) trigger a one-off redraw when they arrive: measure once nothing is loading
  await page.waitForLoadState("networkidle");
  // wait for the chapter move to finish easing (on CI's software rendering this can take well over 4 s). With idle
  // motion still on, the drawing never stops, so this wait itself fails the test (control run: 45 renders in 3 s).
  // The quiet window (4 s) is longer than one CI frame (over a second on a CPU renderer, run 48515665002: a frame
  // already in progress finished inside a 1.5 s window); ambient motion would complete several frames in it.
  await expect.poll(async () => { const a = await renders(); await sleep(4000); return (await renders()) - a; }, { timeout: 30_000, intervals: [0] }).toBe(0);
  const r0 = await renders(); await sleep(3000);
  expect(await page.evaluate(() => (window as any).__lab.stats().tier), "tier unchanged").toBe("low");
  expect(await renders(), "no drawing while paused and untouched").toBe(r0);
  await page.reload();
  await expect(page.locator("button.motion-toggle").first()).toHaveAttribute("aria-pressed", "true");
  await page.waitForFunction(() => (window as any).__lab?.ready, null, { timeout: 60_000 });
  expect(await page.evaluate(() => (window as any).__lab.stage().reduced), "the choice persists across visits").toBe(true);
});

test("A11Y-1 the hidden story rail cannot take keyboard focus", async ({ browser }) => {
  const page = await (await context(browser)).newPage();
  await page.goto("/en/");
  await stageReady(page);
  await chapter(page, 5);
  await expect(page.locator("html")).toHaveClass(/rail-hidden/);
  const focusable = await page.locator(".rail a").evaluateAll((as) => as.filter((a) => { (a as HTMLElement).focus(); return document.activeElement === a; }).length);
  expect(focusable).toBe(0);
});

test("A11Y-3 hovering or tabbing through the product parts does not spam screen readers", async ({ browser }) => {
  const page = await (await context(browser)).newPage();
  await page.goto("/en/");
  await stageReady(page);
  await chapter(page, 3, 1500);
  await page.evaluate(() => {
    (window as any).__liveChanges = 0;
    const mo = new MutationObserver(() => (window as any).__liveChanges++);
    document.querySelectorAll("[aria-live]").forEach((el) => mo.observe(el, { childList: true, characterData: true, subtree: true }));
  });
  for (const b of await page.locator("#prod-list button").all()) { await b.hover(); await b.focus(); await sleep(150); }
  await page.mouse.move(1000, 400); await page.mouse.move(1100, 500); await sleep(300);
  expect(await page.evaluate(() => (window as any).__liveChanges)).toBe(0);
  // a click is a deliberate choice and may be announced
  await page.locator("#prod-list button").first().click();
  await expect(page.locator("#prod-list button").first()).toHaveAttribute("aria-pressed", "true");
});

test("A11Y-2 focusing a list still fading in shows it immediately", async ({ browser }) => {
  const page = await (await context(browser)).newPage();
  await page.goto("/en/works/");
  const first = page.locator("main [data-reveal] a").first();
  await first.focus();
  await sleep(250);
  expect(await first.evaluate((el) => +getComputedStyle(el.closest("[data-reveal]")!).opacity)).toBe(1);
});

test("A11Y-5 a focused link near the bottom of home is never under the story rail", async ({ browser }) => {
  const page = await (await context(browser)).newPage();
  await page.goto("/en/");
  await stageReady(page);
  const links = page.locator(".band-work a");
  for (let i = 0; i < Math.min(4, await links.count()); i++) {
    await links.nth(i).focus();
    await sleep(400);
    const covered = await links.nth(i).evaluate((a) => {
      const rail = document.querySelector(".rail");
      if (!rail || document.documentElement.classList.contains("rail-hidden") || +getComputedStyle(rail).opacity < 0.05) return 0;
      const r = a.getBoundingClientRect(), q = rail.getBoundingClientRect();
      return Math.max(0, Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top));
    });
    expect(covered, `link ${i}`).toBe(0);
  }
});
