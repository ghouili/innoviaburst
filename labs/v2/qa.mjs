// V2 QA: screenshots per chapter × width × theme, console errors, contrast probes, frame timing.
import { chromium } from 'playwright';
const URL = process.env.URL || 'http://localhost:4175/';
const OUT = process.env.OUT || 'qa-out';
const widths = (process.env.WIDTHS || '1440,1024,768,390,320').split(',').map(Number);
const themes = (process.env.THEMES || 'dark,light').split(',');
const chapters = (process.env.CH || '0,1,2,3,4,5').split(',').map(Number);
const variant = process.env.VARIANT || '1';
const heights = { 1440: 900, 1024: 768, 768: 1024, 390: 844, 320: 568 };
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const report = { errors: [], shots: [], perf: [], contrast: [] };
for (const w of widths) for (const theme of themes) {
  const ctx = await b.newContext({ viewport: { width: w, height: heights[w] || 900 }, deviceScaleFactor: 1, hasTouch: w < 768, isMobile: w < 768 });
  await ctx.addInitScript((t) => { try { localStorage.setItem('ib-theme', t); } catch (e) {} }, theme);
  const p = await ctx.newPage();
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') report.errors.push(`${w}/${theme} ${m.type()}: ${m.text()}`); });
  p.on('pageerror', (e) => report.errors.push(`${w}/${theme} pageerror: ${e.message}`));
  await p.goto(URL + '?variant=' + (process.env.VARIANT || '1') + '&q=' + (process.env.Q || 'high'), { waitUntil: 'networkidle' });
  await p.waitForFunction(() => window.__lab?.ready, null, { timeout: 30000 });
  await p.evaluate(() => window.__lab.finishIntro());
  await p.waitForTimeout(300);
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  for (const c of chapters) {
    await p.evaluate((c) => window.__lab.goto(c), c);
    await p.waitForTimeout(450);
    await p.evaluate((c) => window.__lab.goto(c), c);
    const name = `${OUT}/${variant}-${w}-${theme}-ch${c}.png`;
    await p.screenshot({ path: name }); report.shots.push(name);
    // contrast probe: every visible text node's colour vs the rendered pixel behind it is checked offline from the screenshot
    const boxes = await p.evaluate(() => {
      const out = []; const walker = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const n = walker.currentNode; if (!n.textContent.trim()) continue; const el = n.parentElement; const cs = getComputedStyle(el);
        if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
        const r = document.createRange(); r.selectNodeContents(n); const rb = r.getBoundingClientRect();
        if (rb.width < 2 || rb.bottom < 0 || rb.top > innerHeight || rb.right < 0 || rb.left > innerWidth) continue;
        out.push({ t: n.textContent.trim().slice(0, 30), color: cs.color, size: parseFloat(cs.fontSize), weight: cs.fontWeight, x: rb.left, y: rb.top, w: rb.width, h: rb.height });
      }
      return out;
    });
    report.contrast.push({ shot: name, boxes });
  }
  // frame timing at hero + system (software renderer)
  for (const c of [0, 2]) {
    await p.evaluate((c) => { window.__lab.goto(c); window.__lab.release(); }, c);
    const ft = await p.evaluate(() => new Promise((res) => { const t = []; let last = performance.now(); let n = 0;
      function f(now) { t.push(now - last); last = now; if (++n < 90) requestAnimationFrame(f); else res(t.slice(5)); } requestAnimationFrame(f); }));
    const s = [...ft].sort((a, b) => a - b);
    report.perf.push({ w, theme, ch: c, p50: +s[Math.floor(s.length / 2)].toFixed(1), p95: +s[Math.floor(s.length * 0.95)].toFixed(1), stats: await p.evaluate(() => window.__lab.stats()) });
  }
  report.perf[report.perf.length - 1].overflow = overflow;
  await ctx.close();
}
await b.close();
const fs = await import('fs'); fs.writeFileSync(`${OUT}/report-${variant}.json`, JSON.stringify(report, null, 1));
console.log('errors', report.errors.length, report.errors.slice(0, 8));
console.log(report.perf.map((x) => `${x.w}/${x.theme}/ch${x.ch}: p50 ${x.p50}ms p95 ${x.p95}ms calls ${x.stats.calls} dpr ${x.stats.dpr}${x.overflow != null ? ' overflow ' + x.overflow : ''}`).join('\n'));
