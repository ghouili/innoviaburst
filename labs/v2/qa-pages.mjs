// Inner pages QA: full-page screenshots per width and theme, console errors, horizontal overflow.
import { chromium } from 'playwright';
const URL = (process.env.URL || 'http://localhost:4175').replace(/\/$/, '');
// against the production build (URL ending in /en or /fr) the Work index lives at /works/
const onProd = /\/(en|fr)\/?$/.test(URL), route = (pg) => (onProd && pg === 'work' ? 'works' : pg);
const OUT = process.env.OUT || 'qa-pages';
const pages = (process.env.PAGES || 'work,work/sabboura,capabilities,lab,about,contact').split(',');
const widths = (process.env.WIDTHS || '1440,390').split(',').map(Number);
const themes = (process.env.THEMES || 'dark,light').split(',');
const H = { 1440: 900, 1024: 768, 768: 1024, 390: 844, 320: 568 };
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const report = [];
for (const w of widths) for (const theme of themes) {
  const ctx = await b.newContext({ viewport: { width: w, height: H[w] || 900 }, deviceScaleFactor: 1, isMobile: w < 768, hasTouch: w < 768 });
  await ctx.addInitScript((t) => { try { localStorage.setItem('ib-theme', t); } catch (e) {} }, theme);
  for (const pg of pages) {
    const p = await ctx.newPage(); const errs = [];
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    p.on('pageerror', (e) => errs.push('pageerror ' + e.message));
    await p.goto(`${URL}/${route(pg)}/`, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.querySelectorAll('[data-reveal]').forEach((e) => e.classList.add('in')));
    await p.waitForTimeout(900);
    const of = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const name = `${OUT}/${pg.replace('/', '-')}-${w}-${theme}.png`;
    await p.screenshot({ path: name, fullPage: true });
    report.push({ pg, w, theme, overflow: of, errs });
    console.log(pg, w, theme, 'overflow', of, errs.length ? 'ERR ' + errs.join(' | ').slice(0, 300) : '');
    await p.close();
  }
  await ctx.close();
}
await b.close();
