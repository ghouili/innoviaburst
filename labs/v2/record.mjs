// Frame-stepped motion capture: every frame is rendered deterministically, then
// assembled at 30 fps. Software renderer cannot play this in real time; the
// video shows the choreography as authored, not measured frame rate.
import { chromium } from 'playwright';
import { execSync } from 'child_process';
import fs from 'fs';
const URL = process.env.URL || 'http://localhost:4175/';
const OUT = process.env.OUT || 'motion';
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
async function clip(name, vp, theme, frames) {
  const dir = `${OUT}/${name}`; fs.mkdirSync(dir, { recursive: true });
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, isMobile: vp.width < 768, hasTouch: vp.width < 768 });
  await ctx.addInitScript((t) => localStorage.setItem('ib-theme', t), theme);
  const p = await ctx.newPage();
  await p.goto(URL + '?q=high', { waitUntil: 'networkidle' }); await p.waitForFunction(() => window.__lab?.ready);
  let i = 0;
  for (const f of frames) {
    await p.evaluate(f.js, f.arg);
    await p.screenshot({ path: `${dir}/${String(i++).padStart(4, '0')}.jpg`, quality: 88, type: 'jpeg' });
  }
  await ctx.close();
  execSync(`ffmpeg -loglevel error -y -framerate 30 -i ${dir}/%04d.jpg -c:v libx264 -preset veryfast -crf 20 -pix_fmt yuv420p ${OUT}/${name}.mp4`);
  console.log(name, i, 'frames');
}
const ease = (t) => t * t * (3 - 2 * t);
const intro = (n) => Array.from({ length: n }, (_, k) => ({ js: (x) => window.__lab.introAt(x), arg: k / (n - 1) }));
const journey = (n) => [{ js: () => window.__lab.finishIntro() }, ...Array.from({ length: n }, (_, k) => ({ js: (x) => window.__lab.goto(x), arg: +(ease(k / (n - 1)) * 0 + (k / (n - 1)) * 5).toFixed(4) }))];
const which = (process.env.CLIPS || 'intro-desktop,journey-desktop,journey-mobile').split(',');
if (which.includes('intro-desktop')) await clip('intro-desktop-dark', { width: 1280, height: 720 }, 'dark', intro(96));
if (which.includes('journey-desktop')) await clip('journey-desktop-dark', { width: 1280, height: 720 }, 'dark', journey(+(process.env.ND || 300)));
if (which.includes('journey-mobile')) await clip('journey-mobile-light', { width: 390, height: 844 }, 'light', journey(+(process.env.NM || 240)));
await b.close();
