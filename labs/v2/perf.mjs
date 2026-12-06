// Performance probe under the available (software) renderer. Reports load
// metrics, transfer sizes and frame timing for both quality tiers.
import { chromium } from 'playwright';
const URL = process.env.URL || 'http://localhost:4175/';
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const rows = [];
for (const [w, h] of [[1440, 900], [390, 844]]) for (const q of ['high', 'low']) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const p = await ctx.newPage(); let bytes = 0; const byType = {};
  p.on('response', async (r) => { try { const len = (await r.body()).length; bytes += len; const t = r.url().split('?')[0].split('.').pop(); byType[t] = (byType[t] || 0) + len; } catch (e) {} });
  await p.addInitScript(() => { window.__lcp = 0; window.__cls = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
  const t0 = Date.now();
  await p.goto(URL + '?q=' + q, { waitUntil: 'networkidle' });
  await p.waitForFunction(() => window.__lab?.ready); const ready = Date.now() - t0;
  await p.waitForTimeout(3500);
  const m = await p.evaluate(() => ({ lcp: Math.round(window.__lcp), cls: +window.__cls.toFixed(4), fcp: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0), dcl: Math.round(performance.timing.domContentLoadedEventEnd - performance.timing.navigationStart) }));
  const ft = await p.evaluate(() => new Promise((res) => { window.__lab.finishIntro(); const t = []; let last = performance.now(), n = 0; function f(now) { t.push(now - last); last = now; if (++n < 120) requestAnimationFrame(f); else res(t.slice(10)); } requestAnimationFrame(f); }));
  const s = ft.sort((a, b) => a - b);
  const st = await p.evaluate(() => window.__lab.stats());
  const heap = await p.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null);
  rows.push({ w, q, tier: st.tier, ready_ms: ready, ...m, kb: Math.round(bytes / 1024), byType: Object.fromEntries(Object.entries(byType).map(([k, v]) => [k, Math.round(v / 1024)])), p50: +s[s.length >> 1].toFixed(1), p95: +s[Math.floor(s.length * 0.95)].toFixed(1), fps: +(1000 / s[s.length >> 1]).toFixed(1), calls: st.calls, tris: st.triangles, dpr: st.dpr, heapMB: heap, gpu: st.gpu });
  await ctx.close();
}
await b.close();
console.log(JSON.stringify(rows, null, 1));
