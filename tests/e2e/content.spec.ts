import { test, expect } from "@playwright/test";
import { context } from "./helpers";

// Commercial clarity: a buyer can tell what InnoviaBurst builds, for whom, and how to start,
// in the first screen, and reach a pathway for consulting, web, mobile and integration.

const PATHWAYS = ["consulting", "web", "mobile", "integration"];

for (const loc of ["en", "fr"]) {
  test(`MSG-1 ${loc}: the first screen names the services`, async ({ browser }) => {
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      const page = await (await context(browser, { viewport: { width: w, height: h } })).newPage();
      await page.goto(`/${loc}/`);
      const firstScreen = await page.evaluate(() => {
        const out: string[] = [];
        document.querySelectorAll(".hero :is(.eyebrow, h1, .lede)").forEach((e) => { const r = e.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) out.push(e.textContent || ""); });
        return out.join(" ").toLowerCase();
      });
      for (const word of loc === "en" ? ["web", "mobile", "integration"] : ["web", "mobile", "intégration"]) expect(firstScreen, `${w}px`).toContain(word);
    }
  });

  test(`PATH ${loc}: home offers a pathway for each buyer intent, each landing on a real section`, async ({ browser }) => {
    const page = await (await context(browser)).newPage();
    await page.goto(`/${loc}/`);
    for (const p of PATHWAYS) {
      const link = page.locator(`.band-offers a[href="/${loc}/capabilities#${p}"]`);
      await expect(link, p).toHaveCount(1);
    }
    await page.goto(`/${loc}/capabilities/`);
    for (const p of PATHWAYS) {
      const sec = page.locator(`#${p}`);
      await expect(sec, p).toHaveCount(1);
      // every pathway ends in a contact link that carries the intent
      await expect(sec.locator(`a[href^="/${loc}/contact?goal="]`).first(), p).toBeAttached();
    }
  });

  test(`PATH ${loc}: Services navigation lists the pathways on V2 and React pages`, async ({ browser }) => {
    const page = await (await context(browser)).newPage();
    for (const path of [`/${loc}/`, `/${loc}/ai-ops-sprint/`]) {
      await page.goto(path);
      // the React dropdown renders its items when opened, as a visitor would
      if (path.includes("ai-ops-sprint")) {
        // test correction: the React header only responds once hydrated, and the menu items exist once it is open
        await page.waitForLoadState("networkidle");
        await page.locator("header button", { hasText: "Services" }).first().click();
        await page.locator("[role=menu] a[href*='/capabilities#']").first().waitFor();
      }
      const hrefs = await page.locator("header a[href*='/capabilities#'], [role=menu] a[href*='/capabilities#']").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
      for (const p of PATHWAYS) expect(hrefs.some((h) => h!.endsWith(`#${p}`)), `${path} ${p}`).toBe(true);
    }
  });

  test(`MSG-5 ${loc}: structured data describes each pathway as a Service`, async ({ request }) => {
    const html = await (await request.get(`/${loc}/capabilities/`)).text();
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    const flat = JSON.stringify(blocks);
    for (const p of PATHWAYS) expect(flat, p).toContain(`/capabilities#${p}`);
    const services = blocks.flatMap((b) => (b["@graph"] || [b])).filter((n: any) => n["@type"] === "Service");
    expect(services.length).toBeGreaterThanOrEqual(4);
    for (const s of services) expect(s.provider, s.name).toBeTruthy();
  });
}

test("PATH contact offers every intent, and pathway CTAs preselect it", async ({ browser }) => {
  const page = await (await context(browser)).newPage();
  await page.goto("/en/capabilities/");
  // test correction: the row slides in (700 ms) when scrolled into view; clicking mid-slide missed the link
  const cta = page.locator("#mobile a[href*='/contact?goal=']").first();
  await cta.scrollIntoViewIfNeeded();
  await expect(page.locator("#mobile")).toHaveClass(/\bin\b/);
  await page.waitForTimeout(900);
  await cta.click();
  await expect(page.locator("input[name=goal][data-key=mobile]")).toBeChecked();
  for (const k of ["consulting", "web", "mobile", "integrate", "automate", "product", "other"]) await expect(page.locator(`input[name=goal][data-key=${k}]`)).toHaveCount(1);
});
