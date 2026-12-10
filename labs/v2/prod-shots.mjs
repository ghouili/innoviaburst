import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const W = +(process.env.W || 1440), H = W < 768 ? 844 : 900, theme = process.env.THEME || 'dark';
const ctx = await b.newContext({ viewport: { width: W, height: H }, isMobile: W < 768, hasTouch: W < 768 });
await ctx.addInitScript((t) => localStorage.setItem('ib-theme', t), theme);
const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await p.goto((process.env.URL || 'http://localhost:4175/') + '?q=high', { waitUntil: 'networkidle' }); await p.waitForFunction(() => window.__lab?.ready, null, { timeout: 60000 });
await p.evaluate(() => window.__lab.finishIntro());
for (const [name, pr, f] of [['building', -1, null], ['assembled', 0.2, null], ['focus-interface', 0.2, 'interface'], ['exploded', W < 768 ? 0.3 : 0.95, null], ['exploded-dataflow', W < 768 ? 0.3 : 0.95, 'dataflow']]) {
  if (pr < 0) { await p.evaluate(() => { window.__lab.goto(2.78); }); await p.waitForTimeout(300); await p.evaluate(() => window.__lab.goto(2.78)); await p.screenshot({ path: `qa-prod3/${W}-${theme}-${name}.png` }); continue; }
  await p.evaluate(([pr, f, name]) => { if (name.startsWith('exploded') && innerWidth < 768 && document.getElementById('prod-explode').getAttribute('aria-pressed') !== 'true') document.getElementById('prod-explode').click(); return window.__lab.prodAt(pr, f); }, [pr, f, name]); await p.waitForTimeout(400); await p.evaluate(([pr, f]) => window.__lab.prodAt(pr, f), [pr, f]);
  await p.screenshot({ path: `qa-prod3/${W}-${theme}-${name}.png` });
}
console.log('errors', errs.filter((e) => !/GPU stall/.test(e)));
await b.close();
