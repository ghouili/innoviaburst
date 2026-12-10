#!/usr/bin/env node
/**
 * Before/after evidence for V2.1. Captures the same named scenes from two builds so every
 * significant visual change has a matching pair:
 *
 *   node scripts/capture-evidence.mjs before https://innoviaburst.com     # production (the baseline)
 *   node scripts/capture-evidence.mjs after  http://localhost:5055        # the V2.1 build
 *
 * Output: docs/v2.1/evidence/<scene>/<before|after>.png and an index in docs/v2.1/evidence/scenes.json.
 * WebGL runs on SwiftShader (software), so the sculpture is drawn at the "soft" quality tier.
 * ?debug enables the page's QA hooks (window.__lab) on production too; nothing is submitted anywhere:
 * every request to a third-party host is blocked.
 */
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const [label, base] = process.argv.slice(2);
if (!/^(before|after)$/.test(label || "") || !base) {
  console.error("usage: node scripts/capture-evidence.mjs <before|after> <base-url> [scene-filter]");
  process.exit(2);
}
const only = process.argv[4] ? new RegExp(process.argv[4]) : null;
const OUT = path.resolve("docs/v2.1/evidence");
const host = new URL(base).host;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CONSENT = JSON.stringify({ preferences: { necessary: true, analytics: false, marketing: false, functional: false }, timestamp: new Date().toISOString(), version: "1.0" });

async function ctxFor(browser, { w = 1440, h = 900, theme = "dark", consent = true, js = true, webgl = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 768, hasTouch: w < 1024, javaScriptEnabled: js });
  await ctx.addInitScript(({ theme, consent, CONSENT }) => {
    try { localStorage.setItem("ib-theme", theme); if (consent) localStorage.setItem("innoviaburst_cookie_consent", CONSENT); } catch {}
  }, { theme, consent, CONSENT });
  if (!webgl) await ctx.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; });
  // only the site under test: fonts are self-hosted, and no form may reach EmailJS
  await ctx.route((u) => u.host !== host, (r) => r.abort());
  return ctx;
}
const url = (p) => base.replace(/\/$/, "") + p + (p.includes("?") ? "&" : "?") + "debug";
const ready = (page) => page.waitForFunction(() => window.__lab?.ready, null, { timeout: 60000 }).then(() => page.evaluate(() => window.__lab.finishIntro()));
const goto = async (page, c, settle = 1200) => { await page.evaluate((c) => window.__lab.goto(c), c); await sleep(settle); await page.evaluate((c) => window.__lab.goto(c), c); await sleep(200); };
const revealAll = (page) => page.evaluate(() => document.querySelectorAll("[data-reveal]").forEach((e) => e.classList.add("in")));

// name -> { what, run(browser) => page to screenshot (or [page, clip]) }
const SCENES = {
  "home-hero-1440-dark-en": { what: "MSG-1 first screen, desktop", run: async (b) => { const p = await (await ctxFor(b)).newPage(); await p.goto(url("/en/")); await ready(p); await sleep(600); return p; } },
  "home-hero-1440-light-fr": { what: "MSG-1 first screen, French, light", run: async (b) => { const p = await (await ctxFor(b, { theme: "light" })).newPage(); await p.goto(url("/fr/")); await ready(p); await sleep(600); return p; } },
  "home-hero-390-dark-en": { what: "MSG-1 first screen, phone", run: async (b) => { const p = await (await ctxFor(b, { w: 390, h: 844 })).newPage(); await p.goto(url("/en/")); await ready(p); await sleep(600); return p; } },
  "home-hero-768x1024-dark-fr": { what: "MSG-1 first screen, tablet, French", run: async (b) => { const p = await (await ctxFor(b, { w: 768, h: 1024 })).newPage(); await p.goto(url("/fr/")); await ready(p); await sleep(600); return p; } },
  "home-services-768x1024-light-en": { what: "PATH home services band, tablet", run: async (b) => { const p = await (await ctxFor(b, { w: 768, h: 1024, theme: "light" })).newPage(); await p.goto(url("/en/")); await ready(p); await revealAll(p); await p.locator(".band-offers").scrollIntoViewIfNeeded(); await sleep(1200); return [p, ".band-offers"]; } },
  "capabilities-what-768x1024-dark-en": { what: "PATH capabilities practices, tablet", run: async (b) => { const p = await (await ctxFor(b, { w: 768, h: 1024 })).newPage(); await p.goto(url("/en/capabilities/")); await revealAll(p); await sleep(900); return [p, "#what"]; } },
  "footer-motion-1440-dark-en": { what: "RM-2 footer with the Pause motion control", run: async (b) => { const p = await (await ctxFor(b)).newPage(); await p.goto(url("/en/about/")); await revealAll(p); await p.locator(".site-footer").scrollIntoViewIfNeeded(); await sleep(800); return [p, ".site-footer"]; } },
  "home-services-1440-dark-en": { what: "PATH home services band", run: async (b) => { const p = await (await ctxFor(b)).newPage(); await p.goto(url("/en/")); await ready(p); await revealAll(p); await p.locator(".band-offers").scrollIntoViewIfNeeded(); await sleep(1200); return [p, ".band-offers"]; } },
  "home-services-390-light-fr": { what: "PATH home services band, phone, French", run: async (b) => { const p = await (await ctxFor(b, { w: 390, h: 844, theme: "light" })).newPage(); await p.goto(url("/fr/")); await ready(p); await revealAll(p); await p.locator(".band-offers").scrollIntoViewIfNeeded(); await sleep(1200); return [p, ".band-offers"]; } },
  "capabilities-what-1440-dark-en": { what: "PATH capabilities practices", run: async (b) => { const p = await (await ctxFor(b)).newPage(); await p.goto(url("/en/capabilities/")); await revealAll(p); await sleep(900); return [p, "#what"]; } },
  "capabilities-what-390-light-fr": { what: "PATH capabilities practices, phone, French", run: async (b) => { const p = await (await ctxFor(b, { w: 390, h: 844, theme: "light" })).newPage(); await p.goto(url("/fr/capabilities/")); await revealAll(p); await sleep(900); return [p, "#what"]; } },
  "nav-services-1440-dark-en": { what: "PATH Services menu", run: async (b) => { const p = await (await ctxFor(b)).newPage(); await p.goto(url("/en/about/")); await p.locator(".nav-dd-btn").click(); await sleep(400); return p; } },
  "contact-goal-1440-dark-en": { what: "PATH contact intents", run: async (b) => { const p = await (await ctxFor(b)).newPage(); await p.goto(url("/en/contact/")); await revealAll(p); await sleep(900); return p; } },
  "contact-goal-390-light-fr": { what: "PATH contact intents, phone, French", run: async (b) => { const p = await (await ctxFor(b, { w: 390, h: 844, theme: "light" })).newPage(); await p.goto(url("/fr/contact/")); await revealAll(p); await sleep(900); return p; } },
  "nojs-home-1440-en": { what: "NOJS-1/4 home without JavaScript (full page)", full: true, run: async (b) => { const p = await (await ctxFor(b, { js: false })).newPage(); await p.goto(url("/en/")); await sleep(800); return p; } },
  "nojs-contact-1440-en": { what: "NOJS-2 contact without JavaScript", run: async (b) => { const p = await (await ctxFor(b, { js: false })).newPage(); await p.goto(url("/en/contact/")); await sleep(500); return p; } },
  "nojs-nav-390-en": { what: "NOJS-3 phone navigation without JavaScript", run: async (b) => { const p = await (await ctxFor(b, { w: 390, h: 844, js: false })).newPage(); await p.goto(url("/en/about/")); await sleep(500); return p; } },
  "landscape-hero-844x390-en": { what: "LAY-1 landscape phone, hero", run: async (b) => { const p = await (await ctxFor(b, { w: 844, h: 390 })).newPage(); await p.goto(url("/en/")); await ready(p); await goto(p, 0); return p; } },
  "landscape-system-844x390-fr": { what: "LAY-1 landscape phone, System", run: async (b) => { const p = await (await ctxFor(b, { w: 844, h: 390 })).newPage(); await p.goto(url("/fr/")); await ready(p); await goto(p, 2); return p; } },
  "cookie-banner-844x390-fr": { what: "LAY-2 React cookie banner, landscape phone, French", run: async (b) => { const p = await (await ctxFor(b, { w: 844, h: 390, consent: false })).newPage(); await p.goto(url("/fr/ai-ops-sprint/")); await sleep(1500); return p; } },
  "cookie-banner-768x1024-fr": { what: "LAY-2 React cookie banner, tablet, French", run: async (b) => { const p = await (await ctxFor(b, { w: 768, h: 1024, consent: false })).newPage(); await p.goto(url("/fr/ai-ops-sprint/")); await sleep(1500); return p; } },
  "hero-exit-1440-dark-en": { what: "LAY-3 statistics while leaving the hero", run: async (b) => { const p = await (await ctxFor(b)).newPage(); await p.goto(url("/en/")); await ready(p); await p.evaluate(() => window.__lab.to(Math.round(innerHeight * 0.33))); await sleep(1200); return p; } },
  "hero-exit-390-dark-en": { what: "LAY-4 CTAs while leaving the hero, phone", run: async (b) => { const p = await (await ctxFor(b, { w: 390, h: 844 })).newPage(); await p.goto(url("/en/")); await ready(p); await p.evaluate(() => window.__lab.to(Math.round(innerHeight * 0.25))); await sleep(1200); return p; } },
  "nowebgl-system-1440-dark-en": { what: "WGL-3 System chapter without WebGL", run: async (b) => { const p = await (await ctxFor(b, { webgl: false })).newPage(); await p.goto(url("/en/")); await sleep(1500); await p.evaluate(() => scrollTo(0, document.getElementById("system").offsetTop)); await sleep(1500); return p; } },
  "context-lost-system-1440-dark-en": { what: "WGL-2 WebGL context lost on System", run: async (b) => { const p = await (await ctxFor(b)).newPage(); await p.goto(url("/en/")); await ready(p); await goto(p, 2, 1800); await p.evaluate(() => window.__lab.stage().renderer.getContext().getExtension("WEBGL_lose_context").loseContext()); await sleep(1500); return p; } },
  "product-landing-1440-dark-en": { what: "WGL-6 Product chapter reached from the story rail", run: async (b) => { const p = await (await ctxFor(b)).newPage(); await p.goto(url("/en/")); await ready(p); await p.locator('.rail a[href="#product"]').click(); await sleep(3500); return p; } },
  "capabilities-demo-390-fr": { what: "LAY-6 capabilities demo section, phone", run: async (b) => { const p = await (await ctxFor(b, { w: 390, h: 844 })).newPage(); await p.goto(url("/fr/capabilities/")); await revealAll(p); await p.locator("#sim-title").scrollIntoViewIfNeeded(); await sleep(900); return p; } },
};

const browser = await chromium.launch({ executablePath: process.env.PW_EXECUTABLE || undefined, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const indexFile = path.join(OUT, "scenes.json");
const index = fs.existsSync(indexFile) ? JSON.parse(fs.readFileSync(indexFile, "utf8")) : {};
for (const [name, scene] of Object.entries(SCENES)) {
  if (only && !only.test(name)) continue;
  const dir = path.join(OUT, name); fs.mkdirSync(dir, { recursive: true });
  try {
    const r = await scene.run(browser);
    const [page, clip] = Array.isArray(r) ? r : [r, null];
    const file = path.join(dir, `${label}.png`);
    if (clip && (await page.locator(clip).count())) await page.locator(clip).first().screenshot({ path: file });
    else await page.screenshot({ path: file, fullPage: !!scene.full });
    index[name] = { ...(index[name] || {}), what: scene.what, [label]: { base, at: new Date().toISOString() } };
    console.log("ok  ", name);
    await page.context().close();
  } catch (e) {
    index[name] = { ...(index[name] || {}), what: scene.what, [label]: { base, error: String(e).slice(0, 200) } };
    console.log("FAIL", name, String(e).slice(0, 160));
  }
}
fs.writeFileSync(indexFile, JSON.stringify(index, null, 2) + "\n");
await browser.close();
