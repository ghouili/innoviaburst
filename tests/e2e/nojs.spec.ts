import { test, expect } from "@playwright/test";
import { context, V2_PAGES } from "./helpers";

// NOJS-1..5, WGL-4: every V2 page must be readable and usable without JavaScript, and when the
// JavaScript bundle fails to load. Animations are an enhancement, never a gate on content.

const hiddenText = () => {
  let total = 0, hidden = 0;
  const walker = document.createTreeWalker(document.querySelector("main")!, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = (n.textContent || "").trim();
    const el = n.parentElement!;
    // .js-only: controls that need a script (the multi-step form) are deliberately not offered without one
    if (!t || el.closest(".sr-only, [hidden], .hp, script, style, .js-only, [data-step]:not([data-step='0'])")) continue;
    total += t.length;
    // hidden by opacity or visibility (what the reveal gate does); display:none is a deliberate responsive choice
    if (el.checkVisibility() && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true } as any)) hidden += t.length;
  }
  return { total, hidden, pct: total ? Math.round((1000 * hidden) / total) / 10 : 0 };
};

for (const loc of ["en", "fr"]) {
  for (const p of V2_PAGES) {
    test(`NOJS-1 ${loc}${p}: all text visible without JavaScript`, async ({ browser }) => {
      const ctx = await context(browser, { javaScriptEnabled: false });
      const page = await ctx.newPage();
      await page.goto(`/${loc}${p}`);
      const r = await page.evaluate(hiddenText);
      expect(r.total).toBeGreaterThan(50);
      expect(r.pct, `${r.hidden}/${r.total} characters hidden`).toBe(0);
    });
  }
}

for (const p of ["/en/", "/en/contact/", "/fr/works/"]) {
  test(`NOJS-1 ${p}: content appears when the JavaScript bundle fails to load`, async ({ browser }) => {
    const ctx = await context(browser);
    await ctx.route("**/assets/v2/**/*.js", (r) => r.abort());
    const page = await ctx.newPage();
    await page.goto(p);
    // the failsafe reveal may wait a moment for a slow bundle, but never longer than 3 s
    await expect.poll(() => page.evaluate(hiddenText).then((r) => r.pct), { timeout: 4000 }).toBe(0);
  });
}

test("NOJS-4 / WGL-4: the hero poster has a real image without JavaScript", async ({ browser }) => {
  // without JavaScript the page is always the dark theme, so the dark poster matches it
  for (const scheme of ["dark", "light"] as const) {
    const theme = "dark";
    const ctx = await context(browser, { javaScriptEnabled: false, colorScheme: scheme });
    const page = await ctx.newPage();
    await page.goto("/en/");
    const img = page.locator(".poster img[src]");
    await expect(img).toHaveJSProperty("complete", true);
    expect(await img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
    expect(await img.evaluate((i: HTMLImageElement) => i.currentSrc)).toContain(`hero-${theme}`);
    await ctx.close();
  }
});

test("NOJS-5: the six system parts are in the HTML", async ({ browser }) => {
  const ctx = await context(browser, { javaScriptEnabled: false });
  for (const loc of ["en", "fr"]) {
    const page = await ctx.newPage();
    await page.goto(`/${loc}/`);
    await expect(page.locator("#parts-list li")).toHaveCount(6);
  }
});

test("NOJS-3: phones without JavaScript still get a usable primary navigation", async ({ browser }) => {
  const ctx = await context(browser, { javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  for (const p of ["/en/", "/fr/about/"]) {
    await page.goto(p);
    // controls that only JavaScript can operate are not offered
    await expect(page.locator(".site-header .menu")).toBeHidden();
    await expect(page.locator(".site-header .theme-toggle")).toBeHidden();
    // and the main sections are reachable by plain links
    const visibleNavLinks = await page.locator(".site-header nav a").evaluateAll((as) => as.filter((a) => (a as HTMLElement).checkVisibility()).length);
    expect(visibleNavLinks).toBeGreaterThanOrEqual(4);
  }
});

test("NOJS-2 / FORM-5: contact without JavaScript offers email and never puts personal data in the URL", async ({ browser }) => {
  const ctx = await context(browser, { javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto("/en/contact/");
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.locator('main a[href^="mailto:contact@innoviaburst.com"]').first()).toBeVisible();
  // the multi-step controls need JavaScript and are not shown without it
  await expect(page.locator("#next")).toBeHidden();
  expect(page.url()).not.toContain("email=");
});

test("NOJS-2: email addresses are excluded from Cloudflare's JavaScript-only obfuscation", async ({ request }) => {
  for (const p of ["/en/", "/fr/", "/en/contact/", "/en/about/"]) {
    const html = await (await request.get(p)).text();
    const mailtos = html.match(/<a[^>]+href="mailto:[^"]+"[^>]*>/g) || [];
    expect(mailtos.length, p).toBeGreaterThan(0);
    // every mailto must sit inside an <!--email_off--> ... <!--/email_off--> block
    const outside = html.replace(/<!--email_off-->[\s\S]*?<!--\/email_off-->/g, "").match(/href="mailto:/g) || [];
    expect(outside.length, `${p}: mailto links outside email_off`).toBe(0);
  }
});
