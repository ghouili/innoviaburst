// Frame-stepped capture of the Product chapter: assemble, explode on scroll, then each part in focus.
import { chromium } from 'playwright';
import { execSync } from 'child_process';
import fs from 'fs';
const OUT = process.env.OUT || 'motion', name = 'product-living-blueprint-' + (process.env.THEME || 'dark');
const dir = `${OUT}/${name}`; fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
await ctx.addInitScript((t) => localStorage.setItem('ib-theme', t), process.env.THEME || 'dark');
const p = await ctx.newPage();
await p.goto('http://localhost:4175/?q=high', { waitUntil: 'networkidle' }); await p.waitForFunction(() => window.__lab?.ready, null, { timeout: 60000 });
await p.evaluate(() => { window.__lab.finishIntro(); window.__prodSteps = 2; });
const ease = (t) => t * t * (3 - 2 * t);
const frames = [];
// enter from System: the chapter float goes 2.6 -> 3 while the product rises
for (let k = 0; k < 40; k++) frames.push({ c: 2.6 + 0.4 * ease(k / 39), pr: 0, f: null });
for (let k = 0; k < 20; k++) frames.push({ pr: 0.05, f: null });
for (let k = 0; k < 70; k++) frames.push({ pr: 0.05 + 0.9 * ease(k / 69), f: null });
for (const f of ['interface', 'dataflow', 'workflow']) for (let k = 0; k < 28; k++) frames.push({ pr: 0.95, f });
for (let k = 0; k < 40; k++) frames.push({ pr: 0.95 - 0.9 * ease(k / 39), f: null });
let i = 0;
for (const fr of frames) {
  if (fr.c !== undefined) await p.evaluate((c) => window.__lab.goto(c), fr.c);
  else await p.evaluate(([pr, f]) => { const l = window.__lab; const s = l.stage(); const y = l.prodAt(pr, f); return y; }, [fr.pr, fr.f]);
  await p.screenshot({ path: `${dir}/${String(i++).padStart(4, '0')}.jpg`, quality: 88, type: 'jpeg' });
}
execSync(`ffmpeg -loglevel error -y -framerate 30 -i ${dir}/%04d.jpg -c:v libx264 -preset veryfast -crf 20 -pix_fmt yuv420p ${OUT}/${name}.mp4`);
console.log(name, i, 'frames'); await b.close();
