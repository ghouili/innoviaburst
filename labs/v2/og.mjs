// Share cards for the V2 pages: public/og/innoviaburst-en.jpg and -fr.jpg (1200 x 630).
// usage (from labs/v2): node og.mjs     needs Playwright with a Chromium build (PW_CHROME can point at the binary)
import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { lockupImg } from '../../scripts/brand/logo.mjs';
const dir = path.dirname(fileURLToPath(import.meta.url));
const font = (p) => pathToFileURL(path.join(dir, 'node_modules/@fontsource', p)).href;
const CARDS = {
  en: { head: ['Ideas into', 'impact'], line: 'AI · Product · Engineering', place: 'Tunis, for teams in Europe and Africa' },
  fr: { head: ['Des idées', 'à l’impact'], line: 'IA · Produit · Ingénierie', place: 'Tunis, pour des équipes en Europe et en Afrique' },
};
const html = (c) => `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: SG; font-weight: 700; src: url(${font('space-grotesk/files/space-grotesk-latin-700-normal.woff2')}); }
@font-face { font-family: SG; font-weight: 500; src: url(${font('space-grotesk/files/space-grotesk-latin-500-normal.woff2')}); }
@font-face { font-family: Mono; font-weight: 500; src: url(${font('ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2')}); }
* { box-sizing: border-box; margin: 0; } body { width: 1200px; height: 630px; background: #101114; color: #f3f1eb; overflow: hidden; position: relative; font-family: SG, sans-serif; }
img { position: absolute; right: 8px; top: 50%; height: 540px; transform: translateY(-50%); }
.copy { position: absolute; left: 64px; top: 0; bottom: 0; width: 560px; display: flex; flex-direction: column; justify-content: space-between; padding: 64px 0 60px; }
.brand svg { display: block; height: 40px; width: auto; color: #f4f2ed; }
h1 { font: 700 104px/0.9 SG; letter-spacing: -0.055em; } h1 span { display: block; white-space: nowrap; } h1 i { font-style: normal; color: #ff5c35; }
.foot { font: 500 17px/1.5 Mono; letter-spacing: 0.06em; text-transform: uppercase; color: #92979d; } .foot b { display: block; font-weight: 500; color: #f3f1eb; }
.rule { width: 56px; height: 3px; background: #ff5c35; margin-bottom: 20px; }
</style><body><img src="${pathToFileURL(path.join(dir, 'public/renders/burst-hero-dark.webp')).href}">
<div class="copy"><div class="brand">${lockupImg()}</div>
<h1><span>${c.head[0]}</span><span>${c.head[1]}<i>.</i></span></h1>
<div class="foot"><div class="rule"></div><b>${c.line}</b>${c.place}</div></div></body>`;
const b = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined });
for (const [lang, c] of Object.entries(CARDS)) {
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  const tmp = path.join(dir, `.og-${lang}.html`); (await import('node:fs')).writeFileSync(tmp, html(c));
  await p.goto(pathToFileURL(tmp).href); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(dir, `public/og/innoviaburst-${lang}.jpg`), type: 'jpeg', quality: 88 });
  if (lang === 'en') (await import('node:fs')).copyFileSync(path.join(dir, 'public/og/innoviaburst-en.jpg'), path.join(dir, '../../public/og.jpg'));
  (await import('node:fs')).unlinkSync(tmp); await p.close(); console.log('wrote', `public/og/innoviaburst-${lang}.jpg`);
}
await b.close();
