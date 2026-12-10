import { test, expect } from "@playwright/test";
import { context, stageReady, chapter, sleep } from "./helpers";

// The Burst sculpture: correct state per chapter on every entry path, and an honest fallback
// when WebGL is missing or lost.

const expectedChapter = () => {
  const s = Array.from(document.querySelectorAll<HTMLElement>(".chapter"));
  let e = 0;
  s.forEach((x, i) => { if (i && scrollY >= x.offsetTop - innerHeight * 0.45) e = i; });
  return e;
};

for (const id of ["spark", "product", "impact"]) {
  test(`WGL-1 reload on #${id} keeps the chapter state and its copy`, async ({ browser }) => {
    const ctx = await context(browser);
    const page = await ctx.newPage();
    await page.goto("/en/");
    await stageReady(page);
    await page.evaluate((i) => { history.scrollRestoration = "auto"; scrollTo(0, document.getElementById(i)!.offsetTop + 40); }, id);
    await sleep(1500);
    for (let run = 0; run < 3; run++) {
      await page.reload();
      await page.waitForFunction(() => (window as any).__lab?.ready, null, { timeout: 60_000 });
      await sleep(2500);
      const r = await page.evaluate((fn) => {
        const e = new Function("return (" + fn + ")()")();
        const sec = document.querySelectorAll<HTMLElement>(".chapter")[e];
        return { e, ch: Math.round((window as any).__lab.layout().chapter), copyIn: +getComputedStyle(sec).getPropertyValue("--in") || 1 };
      }, expectedChapter.toString());
      expect(r.ch, `reload ${run}: stage chapter`).toBe(r.e);
      expect(r.copyIn, `reload ${run}: chapter copy visible`).toBeGreaterThan(0.9);
    }
  });
}

test("WGL-2 context loss hides the blueprint, and the stage recovers on restore", async ({ browser }) => {
  const ctx = await context(browser);
  const page = await ctx.newPage();
  await page.goto("/en/#system");
  await stageReady(page);
  await chapter(page, 2, 1500);
  const before = await page.evaluate(() => document.querySelectorAll("#annotations .callout.on").length);
  expect(before).toBeGreaterThan(0);
  await page.evaluate(() => { (window as any).__lose = (window as any).__lab.stage().renderer.getContext().getExtension("WEBGL_lose_context"); (window as any).__lose.loseContext(); });
  await sleep(1200);
  const lost = await page.evaluate(() => ({
    callouts: document.querySelectorAll("#annotations .callout.on").length,
    leaders: document.querySelectorAll("#blueprint polyline, #blueprint path, #blueprint line").length,
    hint: document.getElementById("stage-hint")!.classList.contains("on") && !document.getElementById("stage-hint")!.classList.contains("gone"),
  }));
  expect(lost).toEqual({ callouts: 0, leaders: 0, hint: false });
  const r0 = await page.evaluate(() => (window as any).__lab.stats().renders);
  await page.evaluate(() => (window as any).__lose.restoreContext());
  await sleep(2500);
  await chapter(page, 2, 1200);
  const restored = await page.evaluate(() => ({ renders: (window as any).__lab.stats().renders, callouts: document.querySelectorAll("#annotations .callout.on").length, ready: document.documentElement.classList.contains("stage-ready") }));
  expect(restored.ready).toBe(true);
  expect(restored.renders).toBeGreaterThan(r0);
  expect(restored.callouts).toBeGreaterThan(0);
});

test("WGL-3 without WebGL the hero poster stays in the hero", async ({ browser }) => {
  const ctx = await context(browser);
  await ctx.addInitScript(() => {
    const g = HTMLCanvasElement.prototype.getContext;
    // @ts-expect-error test override
    HTMLCanvasElement.prototype.getContext = function (t: string, ...a: unknown[]) { return /webgl/.test(t) ? null : g.call(this, t, ...a); };
  });
  const page = await ctx.newPage();
  await page.goto("/en/");
  await expect(page.locator("html")).toHaveClass(/no-webgl/);
  await expect(page.locator(".poster img")).toBeVisible();
  for (const id of ["spark", "system", "impact"]) {
    await page.evaluate((i) => scrollTo(0, document.getElementById(i)!.offsetTop), id);
    await sleep(900);
    const o = await page.evaluate(() => {
      const r = document.getElementById("poster-img")!.getBoundingClientRect();
      return { op: +getComputedStyle(document.querySelector(".poster")!).opacity, onScreen: r.bottom > 80 && r.top < innerHeight - 80 };
    });
    expect(o.op > 0.05 && o.onScreen, `#${id}: hero poster still behind the chapter (opacity ${o.op})`).toBe(false);
  }
  // no interaction hint or annotations for a sculpture that is not there
  await expect(page.locator("#stage-hint")).not.toHaveClass(/\bon\b/);
});

for (const w of [1440, 1024]) {
  test(`WGL-6 Product is fully assembled when its chapter is reached (${w})`, async ({ browser }) => {
    const ctx = await context(browser, { viewport: { width: w, height: w === 1440 ? 900 : 768 } });
    const page = await ctx.newPage();
    await page.goto("/en/");
    await stageReady(page);
    // the chapter rail is how visitors jump there
    await page.locator('.rail a[href="#product"]').click();
    // the rail travels with an eased scroll (up to 2.2 s), then the chapter move plays
    // the defect was the build target stopping at 0.62 where the chapter lands: check the target first...
    await expect.poll(() => page.evaluate(() => (window as any).__lab.stage().target.build), { timeout: 8000 }).toBeGreaterThan(0.95);
    // ...then the drawn model reaching it. The stage caps a frame's step at 50 ms, so at the few frames per
    // second of CI's software rendering the easing takes longer in real time (CI run 48477922054: 0.75 at 8 s).
    await expect.poll(() => page.evaluate(() => (window as any).__lab.stage().cur.build), { timeout: 30000 }).toBeGreaterThan(0.95);
    // the callouts are drawn with the model: same allowance as the drawn build (CI run 48480227956: 0 after 4 s)
    await expect.poll(() => page.evaluate(() => document.querySelectorAll("#annotations .callout.on").length), { timeout: 30000 }).toBeGreaterThanOrEqual(3);
  });
}

test("THM-3 light theme starts on the light backdrop (no grey wash)", async ({ browser }) => {
  const ctx = await context(browser, { theme: "light" });
  const page = await ctx.newPage();
  await page.goto("/en/");
  await page.waitForFunction(() => document.documentElement.classList.contains("stage-ready"), null, { timeout: 60_000 });
  expect(await page.evaluate(() => (window as any).__lab.stage().toneCur)).toBeGreaterThan(0.98);
});

test("NOJS-6 a slow model never hides hero copy that is already on screen", async ({ browser }) => {
  const ctx = await context(browser);
  await ctx.route("**/models/burst-*", async (r) => { await sleep(5000); await r.continue(); });
  const page = await ctx.newPage();
  await page.goto("/en/");
  await expect(page.locator(".hero .lede")).toBeVisible();
  await sleep(1500);
  // sample the lede's opacity until the stage is ready and the intro has had time to run
  const samples: number[] = [];
  for (let i = 0; i < 24; i++) {
    samples.push(await page.evaluate(() => +getComputedStyle(document.querySelector(".hero .lede")!).opacity));
    await sleep(350);
  }
  // the lede rests at 0.86 opacity by design; a re-hide drops it to 0
  expect(Math.min(...samples), samples.join(",")).toBeGreaterThan(0.8);
});

test("IDM: the 3D model is fetched from an extensionless URL as model/gltf-binary, and the sculpture loads", async ({ browser }) => {
  // Download managers (Internet Download Manager) take over requests that look like file downloads: a .glb name or
  // a generic application/octet-stream type. Production served exactly that and IDM opened a download window.
  const ctx = await context(browser);
  const page = await ctx.newPage();
  const models: { url: string; type: string; status: number }[] = [];
  page.on("response", (r) => { if (r.url().includes("/models/")) models.push({ url: r.url(), type: r.headers()["content-type"] || "", status: r.status() }); });
  await page.goto("/en/");
  await stageReady(page);
  expect(models.length).toBeGreaterThan(0);
  for (const m of models) {
    expect(new URL(m.url).pathname, "no file extension").toMatch(/^\/models\/burst-[123]$/);
    expect(m.type).toBe("model/gltf-binary");
    expect(m.status).toBe(200);
  }
  await expect(page.locator("html")).toHaveClass(/stage-ready/);
  await expect(page.locator("html")).not.toHaveClass(/no-webgl|stage-failed/);
});
