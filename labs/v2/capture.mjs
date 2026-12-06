import { chromium } from 'playwright';
const out = process.env.OUT || 'capture';
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const errors = [];
async function shoot(vp, name, steps) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  p.on('console', m => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
  p.on('pageerror', e => errors.push(`${name}: ${e.message}`));
  await p.goto((process.env.URL || 'http://localhost:4173/'), { waitUntil: 'networkidle' });
  await p.waitForFunction(() => window.__lab?.ready);
  await p.waitForTimeout(1500);
  const fps = await p.evaluate(() => window.__lab.fps);
  for (const [p0, label] of steps) {
    await p.evaluate(x => window.__lab.goto(x), p0);
    await p.waitForTimeout(700);
    await p.evaluate(x => window.__lab.setProgress(x), p0);
    await p.screenshot({ path: `${out}/${name}-${label}.png` });
  }
  const info = await p.evaluate(() => window.__lab.info());
  // horizontal overflow check
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  console.log(name, JSON.stringify({ fps: +fps.toFixed(1), overflow, ...info }));
  await ctx.close();
}
const steps = [[0,'1-burst'],[0.333,'2-exploded-blueprint'],[0.5,'3a-material-midway'],[0.667,'3b-light'],[1,'4-editorial']];
await shoot({ width: 1440, height: 900 }, 'desktop', steps);
await shoot({ width: 390, height: 844 }, 'mobile', [[0,'1-burst'],[0.333,'2-exploded-blueprint'],[0.667,'3b-light'],[1,'4-editorial']]);
// recording: real scroll through the page
const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: out + '/video', size: { width: 1280, height: 720 } } });
const p = await ctx.newPage();
await p.goto((process.env.URL || 'http://localhost:4173/')); await p.waitForFunction(() => window.__lab?.ready); await p.waitForTimeout(800);
for (let i = 0; i < 60; i++) { await p.mouse.wheel(0, 90); await p.waitForTimeout(110); }
await p.waitForTimeout(800); await ctx.close();
console.log('errors', JSON.stringify(errors));
await b.close();
