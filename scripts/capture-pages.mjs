#!/usr/bin/env node
/**
 * Visual consistency sheets: every sitemap page, EN (dark) and FR (light), at desktop 1440, tablet 768 and phone 390.
 * One page at a time, one browser, so it stays light on memory. Full-page shots go to a scratch folder; one
 * contact sheet per page (rows EN/FR, columns desktop/tablet/phone, full height scaled down) is written to
 * docs/v2.1/evidence/pages/<page>.jpg.
 *
 *   node scripts/capture-pages.mjs <base-url> <scratch-dir> [page-filter]
 *
 * Reveal animations are completed and transitions switched off, so the sheets show the settled page. The home page
 * is a scroll story with a fixed 3D stage: its sheet shows the first screen; its chapters are covered by the
 * before/after scenes in docs/v2.1/evidence/<scene>/.
 */
import { chromium } from "@playwright/test";
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";

const [base, scratch, filter] = process.argv.slice(2);
if (!base || !scratch) { console.error("usage: node scripts/capture-pages.mjs <base-url> <scratch-dir> [filter]"); process.exit(2); }
const PAGES = ["", "about", "capabilities", "lab", "contact", "work/sabboura", "works", "automations", "resources", "industries", "training", "trust", "subprocessors", "privacy", "cookies", "terms", "ai-ops-sprint", "automation-build", "mvp-launch"];
const SIZES = [[1440, 900], [768, 1024], [390, 844]];
const LOCALES = [["en", "dark"], ["fr", "light"]];
const OUT = path.resolve("docs/v2.1/evidence/pages");
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(scratch, { recursive: true });
const CONSENT = JSON.stringify({ preferences: { necessary: true, analytics: false, marketing: false, functional: false }, timestamp: new Date().toISOString(), version: "1.0" });
const host = new URL(base).host;
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const COLW = 320, MAXH = 2600;

for (const pg of PAGES) {
  if (filter && !new RegExp(filter).test(pg || "home")) continue;
  const name = pg ? pg.replace(/\//g, "-") : "home";
  const cells = [];
  for (const [loc, theme] of LOCALES) for (const [w, h] of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 768, hasTouch: w < 1024 });
    await ctx.addInitScript(({ theme, CONSENT }) => { try { localStorage.setItem("ib-theme", theme); localStorage.setItem("innoviaburst_cookie_consent", CONSENT); } catch {} }, { theme, CONSENT });
    await ctx.route((u) => u.host !== host, (r) => r.abort());
    const page = await ctx.newPage();
    await page.goto(`${base}/${loc}/${pg}${pg ? "/" : ""}`, { waitUntil: "load" });
    await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important}" });
    await page.evaluate(() => document.querySelectorAll("[data-reveal]").forEach((e) => e.classList.add("in")));
    if (!pg) { // home: wait for the 3D stage and finish its intro, or the sheet catches the copy mid-fade
      await page.waitForFunction(() => window.__lab?.ready, null, { timeout: 60000 });
      await page.evaluate(() => window.__lab.finishIntro());
    }
    await page.waitForTimeout(pg ? 600 : 1200);
    const file = path.join(scratch, `${name}-${loc}-${w}.png`);
    await page.screenshot({ path: file, fullPage: !!pg });
    await ctx.close();
    const img = sharp(file); const m = await img.metadata();
    const scaled = await img.resize({ width: COLW }).png().toBuffer();
    const sh = Math.min(MAXH, Math.round((m.height * COLW) / m.width));
    cells.push({ buf: await sharp(scaled).extract({ left: 0, top: 0, width: COLW, height: Math.min(sh, (await sharp(scaled).metadata()).height) }).toBuffer(), h: sh });
  }
  const rowH = [Math.max(...cells.slice(0, 3).map((c) => c.h)), Math.max(...cells.slice(3).map((c) => c.h))];
  const gap = 16, W = COLW * 3 + gap * 4, H = rowH[0] + rowH[1] + gap * 3;
  const comp = cells.map((c, i) => ({ input: c.buf, left: gap + (i % 3) * (COLW + gap), top: i < 3 ? gap : gap * 2 + rowH[0] }));
  await sharp({ create: { width: W, height: H, channels: 3, background: "#808080" } }).composite(comp).jpeg({ quality: 72 }).toFile(path.join(OUT, `${name}.jpg`));
  console.log("sheet", name);
}
await browser.close();
