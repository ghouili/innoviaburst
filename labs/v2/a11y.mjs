// WCAG 2.1 AA audit with axe-core on every page, both themes, desktop and mobile.
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
const URL = (process.env.URL || 'http://localhost:4175').replace(/\/$/, '');
// against the production build (URL ending in /en or /fr) the Work index lives at /works/
const onProd = /\/(en|fr)\/?$/.test(URL), route = (pg) => (onProd && pg === 'work' ? 'works' : pg);
const pages = (process.env.PAGES || ',work,work/sabboura,capabilities,lab,about,contact').split(',');
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const agg = {};
for (const [w, h] of [[1440, 900], [390, 844]]) for (const theme of ['dark', 'light']) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 768, hasTouch: w < 768 });
  await ctx.addInitScript((t) => { try { localStorage.setItem('ib-theme', t); } catch (e) {} }, theme);
  for (const pg of pages) {
    const p = await ctx.newPage(); await p.goto(`${URL}/${route(pg)}${pg ? '/' : ''}`, { waitUntil: 'networkidle' });
    await p.evaluate(() => { document.querySelectorAll('[data-reveal]').forEach((e) => e.classList.add('in')); window.__lab?.finishIntro?.(); });
    await p.waitForTimeout(800);
    const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    for (const v of r.violations) for (const n of v.nodes) {
      const k = `${v.id} | ${n.target.join(' ')}`; (agg[k] ||= { impact: v.impact, help: v.help, where: new Set(), summary: n.failureSummary?.split('\n').slice(0, 2).join(' ') }).where.add(`${pg || 'home'}@${w}/${theme}`);
    }
    await p.close();
  }
  await ctx.close();
}
const keys = Object.keys(agg);
console.log('violations (unique element+rule):', keys.length);
for (const k of keys) console.log(`- [${agg[k].impact}] ${k}\n    ${agg[k].help} :: ${[...agg[k].where].slice(0, 4).join(', ')}${agg[k].where.size > 4 ? ' +' + (agg[k].where.size - 4) : ''}\n    ${agg[k].summary || ''}`.slice(0, 600));
await b.close();
