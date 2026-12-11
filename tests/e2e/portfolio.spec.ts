import { test, expect } from "@playwright/test";
import { context, offEdge } from "./helpers";

// P2 portfolio (Work index): every project has one labelled visual, the order and groups are fixed, images are
// responsive and load, nothing identifies the anonymized clients, and the project facts stay the verified ones.

const ORDER = ["facturra", "sabboura", "tnajem", "simplify", "styly", "client-site-paris", "client-site-tunisia", "erp", "lms"];
const IMAGES = ["facturra", "sabboura", "tnajem", "simplify", "styly", "erp", "lms"];
// identifying details of the anonymized client sites: names, domains, phone (never in HTML, alt text or file names)
const CLIENT_LEAK = /aurea|aurée|auréa|zorro|debarras-aurea|07 ?60 ?00 ?79 ?42/i;
const LABEL = { en: /design preview|mockup|illustration/i, fr: /aperçu du design|maquette|illustration/i };

for (const loc of ["en", "fr"] as const) {
  const url = `/${loc}/works`;

  test(`portfolio ${url}: nine projects in order, one labelled visual each, no unverified project`, async ({ request }) => {
    const html = await (await request.get(url)).text();
    const ids = [...html.matchAll(/<div id="([a-z-]+)" class="proj[^"]*"/g)].map((m) => m[1]);
    expect(ids).toEqual(ORDER);
    expect(html).not.toMatch(/Fresh Tenancy|fresh-tenancy/i);
    expect(html, "anonymized clients stay anonymous").not.toMatch(CLIENT_LEAK);
    // each project block has exactly one figure, and its caption says what kind of image it is
    for (const id of ORDER) {
      const block = html.slice(html.indexOf(`<div id="${id}"`), html.indexOf("</figure>", html.indexOf(`<div id="${id}"`)) + 9);
      expect(block.match(/<figure/g)?.length, id).toBe(1);
      expect(block, `${id} caption`).toMatch(new RegExp(`<figcaption[^>]*>[^<]*(${LABEL[loc].source})`, "i"));
    }
    // Styly: not presented as an own product, outside the own-products group
    const styly = html.slice(html.indexOf('<div id="styly"'), html.indexOf("</figure>", html.indexOf('<div id="styly"')));
    expect(styly).not.toContain("kind own");
    expect(html.indexOf('id="other"')).toBeLessThan(html.indexOf('<div id="styly"'));
    expect(html.indexOf('id="products"')).toBeLessThan(html.indexOf('<div id="facturra"'));
    // verified statuses
    expect(html).toContain(loc === "en" ? "Public product preview" : "Aperçu produit public");
    expect(html).toContain(loc === "en" ? "Public pilot (18+)" : "Pilote public (18 ans et +)");
    expect(html).toMatch(loc === "en" ? /Closed beta/ : /Bêta fermée|Bêta privée/);
    expect(html).toMatch(/Hikayet Tounes/);
    expect(html).toMatch(loc === "en" ? /not yet public/ : /pas encore publique/);
    // structured data: the collection lists the same nine projects
    const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    const coll = ld.find((b) => b["@type"] === "CollectionPage");
    expect(coll?.mainEntity?.itemListElement?.map((i: { url: string }) => i.url.split("#")[1])).toEqual(ORDER);
  });

  test(`portfolio ${url}: responsive images load with intrinsic size, alt text and lazy loading`, async ({ browser }) => {
    const ctx = await context(browser);
    const page = await ctx.newPage();
    await page.goto(url);
    await page.evaluate(() => document.querySelectorAll("[data-reveal]").forEach((e) => e.classList.add("in")));
    const imgs = page.locator(".proj .shot img");
    await expect(imgs).toHaveCount(IMAGES.length);
    for (let i = 0; i < IMAGES.length; i++) {
      const img = imgs.nth(i);
      await img.scrollIntoViewIfNeeded();
      const info = await img.evaluate(async (el: HTMLImageElement) => {
        if (!el.complete) await new Promise((r) => el.addEventListener("load", r, { once: true }));
        return { w: el.getAttribute("width"), h: el.getAttribute("height"), alt: el.alt, loading: el.loading, srcset: el.srcset, nat: el.naturalWidth, src: el.currentSrc };
      });
      expect(info.nat, info.src).toBeGreaterThan(0);
      expect([info.w, info.h]).toEqual(["1600", "1001"]);
      expect(info.alt.length, info.src).toBeGreaterThan(30);
      expect(info.loading).toBe("lazy");
      expect(info.srcset).toMatch(/-800\.webp 800w, .*-1600\.webp 1600w/);
      expect(info.src).toMatch(/^.*\/images\/portfolio\/[a-z0-9-]+-(800|1600)\.webp$/);
      expect(info.src, "file names never identify an anonymized client").not.toMatch(CLIENT_LEAK);
    }
    await ctx.close();
  });

  test(`portfolio ${url}: external links go to the project sites, in a new tab`, async ({ request }) => {
    const html = await (await request.get(url)).text();
    const ext = [...html.matchAll(/<a class="go" href="(https:\/\/[^"]+)"([^>]*)>/g)].map((m) => ({ href: m[1], rest: m[2] }));
    expect(ext.map((e) => e.href).sort()).toEqual(["https://facturra.com", "https://sabboura.tn", "https://styly.tn", "https://tnajem.com"]);
    for (const e of ext) expect(e.rest, e.href).toMatch(/target="_blank" rel="noopener"/);
    expect(html).toContain(`href="/${loc}/work/sabboura"`);
  });
}

for (const w of [320, 390, 768, 1024, 1440]) {
  test(`portfolio /fr/works at ${w}px: no horizontal overflow, figures fit their column`, async ({ browser }) => {
    const ctx = await context(browser, { viewport: { width: w, height: 900 } });
    const page = await ctx.newPage();
    await page.goto("/fr/works");
    await page.evaluate(() => document.querySelectorAll("[data-reveal]").forEach((e) => e.classList.add("in")));
    expect(await offEdge(page), `elements past the edge at ${w}px`).toEqual([]);
    const bad = await page.evaluate(() => [...document.querySelectorAll(".proj .shot")].filter((f) => { const r = f.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1; }).length);
    expect(bad).toBe(0);
    await ctx.close();
  });
}

for (const loc of ["en", "fr"] as const) {
  for (const w of [390, 1440]) {
    test(`home /${loc}/ at ${w}px: featured project images keep their 16:10 frame inside the viewport`, async ({ browser }) => {
      const ctx = await context(browser, { viewport: { width: w, height: 900 } });
      const page = await ctx.newPage();
      await page.goto(`/${loc}/`);
      const frames = page.locator(".work-feature .wf-shot .frame");
      await expect(frames).toHaveCount(2);
      for (const f of await frames.all()) {
        await f.scrollIntoViewIfNeeded();
        const r = await f.evaluate((el) => { const b = el.getBoundingClientRect(); const i = el.querySelector("img")!.getBoundingClientRect(); return { w: el.clientWidth, h: el.clientHeight, left: b.left, right: b.right, iw: i.width, ih: i.height }; });
        expect(r.w / r.h).toBeGreaterThan(1.55); expect(r.w / r.h).toBeLessThan(1.65);
        expect(Math.abs(r.iw - r.w)).toBeLessThan(2); expect(Math.abs(r.ih - r.h)).toBeLessThan(2);
        expect(r.left).toBeGreaterThanOrEqual(-1); expect(r.right).toBeLessThanOrEqual(w + 1);
      }
      await ctx.close();
    });
  }
}
