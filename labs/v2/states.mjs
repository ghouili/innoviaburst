// Interaction states: hover/pin a part, keyboard focus, aperture extremes, drag, reduced motion, theme toggle (real-time video).
import { chromium } from 'playwright';
import fs from 'fs';
const URL = process.env.URL || 'http://localhost:4175/'; const OUT = process.env.OUT || 'states'; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage();
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(URL + '?q=high', { waitUntil: 'networkidle' }); await p.waitForFunction(() => window.__lab?.ready); await p.evaluate(() => window.__lab.finishIntro());
// 1 system: pin "Automation" via the parts list (keyboard path)
await p.evaluate(() => window.__lab.goto(2)); await p.waitForTimeout(300);
const btn = p.locator('#parts-list button').nth(2); await btn.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(900);
await p.evaluate(() => window.__lab.goto(2)); await p.screenshot({ path: `${OUT}/system-pinned-automation-keyboard.png` });
// 2 hover a part with the mouse over the object
await btn.press('Enter'); const s = await p.evaluate(() => { const st = window.__lab.stage(); return st.screenRadius(); });
await p.mouse.move(s.cx + s.r * 0.15, s.cy - s.r * 0.35); await p.waitForTimeout(900); await p.evaluate(() => window.__lab.goto(2));
await p.screenshot({ path: `${OUT}/system-hover-part.png` });
// 3 product: aperture 0 and 100 via keyboard on the slider
await p.evaluate(() => window.__lab.goto(3)); const sl = p.locator('#aperture'); await sl.focus();
await p.keyboard.press('Home'); await p.waitForTimeout(1200); await p.evaluate(() => window.__lab.goto(3)); await p.screenshot({ path: `${OUT}/product-aperture-0.png` });
await p.keyboard.press('End'); await p.waitForTimeout(1200); await p.evaluate(() => window.__lab.goto(3)); await p.screenshot({ path: `${OUT}/product-aperture-100.png` });
// 4 drag to rotate
await p.mouse.move(1000, 450); await p.mouse.down(); for (let i = 0; i < 12; i++) { await p.mouse.move(1000 - i * 18, 450); } await p.mouse.up(); await p.waitForTimeout(300);
await p.screenshot({ path: `${OUT}/product-after-drag.png` });
// 5 stage keyboard focus ring
await p.evaluate(() => window.__lab.goto(0)); await p.locator('#stage').focus(); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(600);
await p.screenshot({ path: `${OUT}/hero-stage-keyboard-focus.png` });
const a11y = await p.evaluate(() => ({ stageLabel: document.getElementById('stage').getAttribute('aria-label'), focusables: [...document.querySelectorAll('a,button,input,[tabindex="0"]')].filter((e) => e.offsetParent !== null || e.id === 'stage').length, h1: document.querySelectorAll('h1').length, h2: document.querySelectorAll('h2').length, langs: document.documentElement.lang }));
await ctx.close();
// 6 reduced motion: loads assembled, copy visible, no intro
const c2 = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }); const p2 = await c2.newPage();
await p2.goto(URL + '?q=high', { waitUntil: 'networkidle' }); await p2.waitForFunction(() => window.__lab?.ready); await p2.waitForTimeout(800); await p2.screenshot({ path: `${OUT}/reduced-motion-hero.png` });
await c2.close();
// 7 theme toggle, real-time video at 390 (software renderer, so frame rate is low)
const c3 = await b.newContext({ viewport: { width: 390, height: 844 }, recordVideo: { dir: `${OUT}/video`, size: { width: 390, height: 844 } } }); const p3 = await c3.newPage();
await p3.goto(URL + '?q=high', { waitUntil: 'networkidle' }); await p3.waitForFunction(() => window.__lab?.ready); await p3.evaluate(() => window.__lab.finishIntro()); await p3.waitForTimeout(1200);
await p3.click('.theme-toggle'); await p3.waitForTimeout(2200); await p3.click('.theme-toggle'); await p3.waitForTimeout(2200);
await c3.close(); await b.close();
console.log(JSON.stringify({ errs, a11y }));
