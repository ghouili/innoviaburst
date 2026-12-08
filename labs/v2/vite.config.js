// Multi-page V2 lab. Shared head, header and footer are injected at build time from /partials,
// so every page ships complete static HTML (no client-side templating). French pages under /fr/
// are generated from the English sources by i18n/build_fr.py and use the *.fr partials.
import { defineConfig } from 'vite';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { execFileSync } from 'child_process';
const dir = import.meta.dirname;
const part = (n, fr) => { try { return readFileSync(resolve(dir, 'partials', `${n}${fr ? '.fr' : ''}.html`), 'utf8'); } catch { return readFileSync(resolve(dir, 'partials', n + '.html'), 'utf8'); } };
const en = { main: 'index.html', work: 'work/index.html', sabboura: 'work/sabboura/index.html', capabilities: 'capabilities/index.html', lab: 'lab/index.html', about: 'about/index.html', contact: 'contact/index.html' };
const pages = { ...en, ...Object.fromEntries(Object.entries(en).map(([k, v]) => ['fr_' + k, 'fr/' + v])) };
// IB_INTEGRATED=1: build for the production site (scripts/integrate-v2.mjs). Assets go under /assets/v2,
// the production .env supplies the EmailJS keys, pages are indexable and lose their prototype labels.
const INTEGRATED = process.env.IB_INTEGRATED === '1';
export default defineConfig({
  envDir: INTEGRATED ? resolve(dir, '../..') : dir,
  build: { assetsDir: INTEGRATED ? 'assets/v2' : 'assets', outDir: INTEGRATED ? 'dist-integrated' : 'dist', emptyOutDir: true, rollupOptions: { input: Object.fromEntries(Object.entries(pages).map(([k, v]) => [k, resolve(dir, v)])) } },
  plugins: [{
    name: 'ib-i18n-partials',
    buildStart() { execFileSync('python3', [resolve(dir, 'i18n/build_fr.py')], { stdio: 'inherit' }); },
    transformIndexHtml(html, ctx) {
      if (INTEGRATED) html = html.replace(/<span>(?:V2 prototype · not production|Prototype V2 · hors production)<\/span>\n?/g, '');
      const fr = /<html lang="fr"/.test(html);
      const path = (ctx.path || '/').replace(/index\.html$/, '');
      const enPath = fr ? path.replace(/^\/fr\//, '/') : path, frPath = fr ? path : '/fr' + path;
      const active = (html.match(/<body[^>]*data-page="([^"]+)"/) || [])[1];
      let header = part('header', fr);
      if (active) header = header.replace(`data-nav="${active}"`, `data-nav="${active}" aria-current="page"`);
      const lang = fr ? `<a class="lang" href="${enPath}" hreflang="en" lang="en" >EN<span class="sr-only"> · English version</span></a>` : `<a class="lang" href="${frPath}" hreflang="fr" lang="fr" >FR<span class="sr-only"> · version française</span></a>`;
      header = header.replace('<!--@lang-->', lang);
      const SITE = process.env.SITE_URL || 'https://innoviaburst.com';
      const title = ((html.match(/<title>([^<]*)<\/title>/) || [])[1] || 'innoviaBURST').replace(INTEGRATED ? / \((?:V2 prototype|prototype V2)\)/g : /$^/, '');
      const desc = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
      const alt = `<link rel="canonical" href="${SITE}${path}" />\n<link rel="alternate" hreflang="en" href="${SITE}${enPath}" />\n<link rel="alternate" hreflang="fr" href="${SITE}${frPath}" />\n<link rel="alternate" hreflang="x-default" href="${SITE}${enPath}" />\n`
        + `<meta property="og:type" content="website" />\n<meta property="og:site_name" content="innoviaBURST" />\n<meta property="og:title" content="${title}" />\n<meta property="og:description" content="${desc}" />\n<meta property="og:url" content="${SITE}${path}" />\n<meta property="og:image" content="${SITE}/og/innoviaburst-${fr ? 'fr' : 'en'}.jpg" />\n<meta property="og:locale" content="${fr ? 'fr_FR' : 'en_GB'}" />\n<meta name="twitter:card" content="summary_large_image" />\n`;
      if (INTEGRATED) {
        html = html.replace('<!--@head-->', part('head', fr)).replace(/<meta name="robots" content="noindex, nofollow" \/>\n?/g, '')
          .replace(/ \((?:V2 prototype|prototype V2)\)/g, '');
        html = html.replace(/<span>(?:V2 prototype · not production|Prototype V2 · hors production)<\/span>\n?/g, '');
      }
      html = html.replace('<!--@head-->', part('head', fr)).replace('<!--@header-->', header).replace('<!--@footer-->', part('footer', fr)).replace('</head>', alt + '</head>');
      // the prototype label lives in the footer partial, so it is removed after the partials are in
      if (INTEGRATED) html = html.replace(/<span>(?:V2 prototype · not production|Prototype V2 · hors production)<\/span>\n?/g, '').replace(/ \((?:V2 prototype|prototype V2)\)/g, '');
      return html;
    },
  }],
});
