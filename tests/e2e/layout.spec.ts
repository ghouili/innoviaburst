import { test, expect } from "@playwright/test";
import { context, stageReady, chapter, sleep, textOnObject, objectTop, offEdge, V2_PAGES } from "./helpers";

// The sculpture must never sit on text, statistics or controls, on any viewport, and layouts must
// hold from 320 px phones to 2560 px desktops, in English and in (longer) French.

const rects = (a: DOMRect, b: DOMRect) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

for (const [w, h] of [[1440, 900], [1280, 650], [1024, 768], [390, 844], [320, 568]]) {
  test(`LAY-3/4 hero copy, statistics and CTAs never sit on the sculpture while leaving the hero (${w}x${h})`, async ({ browser }) => {
    const ctx = await context(browser, { viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    await page.goto("/en/");
    await stageReady(page);
    for (const f of [0, 0.15, 0.25, 0.33, 0.45]) {
      await page.evaluate((y) => (window as any).__lab.to(y), Math.round(h * f));
      await sleep(900);
      const hits = await textOnObject(page, ".hero :is(.facts dt, .facts dd, .cta-row a, .fig-label, h1 .line, .lede, .eyebrow)");
      expect(hits, `scroll ${f}vh`).toEqual([]);
    }
  });
}

for (const [w, h] of [[844, 390], [932, 430]]) {
  for (const loc of ["en", "fr"]) {
    test(`LAY-1 landscape ${w}x${h} ${loc}: the sculpture stays below the header and on screen`, async ({ browser }) => {
      const ctx = await context(browser, { viewport: { width: w, height: h }, hasTouch: true });
      const page = await ctx.newPage();
      await page.goto(`/${loc}/`);
      await stageReady(page);
      const header = await page.evaluate(() => document.querySelector(".site-header")!.getBoundingClientRect().bottom);
      await page.addStyleTag({ content: ".site-header{visibility:hidden!important}" });
      for (const c of [0, 1, 2, 4]) {
        await chapter(page, c);
        const top = await objectTop(page);
        expect(top, `chapter ${c}: sculpture not visible`).not.toBeNull();
        expect(top!, `chapter ${c}: sculpture drawn under the header`).toBeGreaterThanOrEqual(header - 2);
      }
    });
  }
}

for (const [w, h] of [[768, 1024], [834, 1194], [844, 390], [1024, 768], [1280, 800], [390, 844]]) {
  test(`LAY-2 React cookie banner fits and stays usable in French (${w}x${h})`, async ({ browser }) => {
    const ctx = await context(browser, { viewport: { width: w, height: h }, consent: false });
    const page = await ctx.newPage();
    await page.goto("/fr/ai-ops-sprint/");
    const c = page.locator("[data-cookie-banner]");
    await expect(c).toBeVisible();
    const r = await c.evaluate((el) => ({ top: el.getBoundingClientRect().top, h: el.getBoundingClientRect().height, desc: el.querySelector("#cookie-banner-desc")!.getBoundingClientRect().width, vh: innerHeight }));
    expect(r.top).toBeGreaterThanOrEqual(0);
    expect(r.h).toBeLessThanOrEqual(r.vh * 0.75);
    expect(r.desc).toBeGreaterThanOrEqual(Math.min(240, w - 64));
    for (const b of await c.locator("button").all()) {
      await b.scrollIntoViewIfNeeded();
      await expect(b).toBeInViewport({ ratio: 1 });
      expect(await b.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), "button label overflows").toBe(true);
    }
  });
}

for (const [w, h] of [[1440, 900], [1024, 768], [390, 844]]) {
  test(`LAY-5 the first-visit stage hint is never under the cookie card (${w}x${h})`, async ({ browser }) => {
    const ctx = await context(browser, { viewport: { width: w, height: h }, consent: false });
    const page = await ctx.newPage();
    await page.goto("/en/");
    await stageReady(page);
    for (let i = 0; i < 12; i++) {
      const r = await page.evaluate(() => {
        const hint = document.getElementById("stage-hint")!, card = document.querySelector("section.consent");
        const on = hint.classList.contains("on") && +getComputedStyle(hint).opacity > 0.05;
        return { on, hint: hint.getBoundingClientRect().toJSON(), card: card && (card as HTMLElement).offsetHeight ? card.getBoundingClientRect().toJSON() : null };
      });
      if (r.on && r.card) expect(rects(r.hint, r.card)).toBe(false);
      await sleep(700);
    }
  });
}

for (const loc of ["en", "fr"]) {
  for (const w of [320, 390, 768, 1024]) {
    test(`LAY-6/7 ${loc} pages keep every element inside the viewport at ${w}px`, async ({ browser }) => {
      const ctx = await context(browser, { viewport: { width: w, height: 900 } });
      const page = await ctx.newPage();
      for (const p of [...V2_PAGES.filter((x) => x !== "/"), "/ai-ops-sprint/", "/training/"]) {
        await page.goto(`/${loc}${p}`);
        await page.evaluate(() => document.querySelectorAll("[data-reveal]").forEach((e) => e.classList.add("in")));
        await sleep(200);
        expect(await offEdge(page), `${loc}${p}`).toEqual([]);
      }
    });
  }
}

test("LAY-7 home: hero facts fit their cells in French at 320px", async ({ browser }) => {
  const ctx = await context(browser, { viewport: { width: 320, height: 568 } });
  const page = await ctx.newPage();
  await page.goto("/fr/");
  const spill = await page.evaluate(() => Array.from(document.querySelectorAll(".facts dt, .facts dd")).filter((e) => e.scrollWidth > (e as HTMLElement).clientWidth + 1 || e.getBoundingClientRect().right > innerWidth).map((e) => e.textContent));
  expect(spill).toEqual([]);
});

test("WGL-7 crossing a breakpoint mid-page keeps the visitor on the same chapter", async ({ browser }) => {
  const ctx = await context(browser, { viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto("/en/");
  await stageReady(page);
  await chapter(page, 2);
  await page.evaluate(() => (window as any).__lab.release());
  await page.setViewportSize({ width: 390, height: 844 });
  // test correction (CI run 48486431132): the old one-sided wait (top >= -2) was already true right after the
  // resize, while the section still sat 90 px below the top, so the exact check ran before the re-anchor
  await expect.poll(() => page.evaluate(() => Math.abs(document.getElementById("system")!.getBoundingClientRect().top)), { timeout: 8000 }).toBeLessThanOrEqual(2);
  await expect.poll(() => page.evaluate(() => Math.round((window as any).__lab.layout().chapter)), { timeout: 8000 }).toBe(2);
});

test("LAY-8 footer links and buttons are 44px tap targets on touch screens", async ({ browser }) => {
  const ctx = await context(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  for (const p of ["/en/", "/fr/about/"]) {
    await page.goto(p);
    const small = await page.evaluate(() => Array.from(document.querySelectorAll(":is(.foot, .foot-row) :is(nav a, .legal a, .legal button)"))
      .filter((e) => (e as HTMLElement).offsetParent && e.getBoundingClientRect().height < 44).map((e) => `${(e.textContent || "").trim()} ${Math.round(e.getBoundingClientRect().height)}`));
    expect(small, p).toEqual([]);
  }
});
