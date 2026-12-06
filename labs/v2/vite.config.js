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
export default defineConfig({
  build: { rollupOptions: { input: Object.fromEntries(Object.entries(pages).map(([k, v]) => [k, resolve(dir, v)])) } },
  plugins: [{
    name: 'ib-i18n-partials',
    buildStart() { execFileSync('python3', [resolve(dir, 'i18n/build_fr.py')], { stdio: 'inherit' }); },
    transformIndexHtml(html, ctx) {
      const fr = /<html lang="fr"/.test(html);
      const path = (ctx.path || '/').replace(/index\.html$/, '');
      const enPath = fr ? path.replace(/^\/fr\//, '/') : path, frPath = fr ? path : '/fr' + path;
      const active = (html.match(/<body[^>]*data-page="([^"]+)"/) || [])[1];
      let header = part('header', fr);
      if (active) header = header.replace(`data-nav="${active}"`, `data-nav="${active}" aria-current="page"`);
      const lang = fr ? `<a class="lang" href="${enPath}" hreflang="en" lang="en" >EN<span class="sr-only"> · English version</span></a>` : `<a class="lang" href="${frPath}" hreflang="fr" lang="fr" >FR<span class="sr-only"> · version française</span></a>`;
      header = header.replace('<!--@lang-->', lang);
      const alt = `<link rel="alternate" hreflang="en" href="${enPath}" />\n<link rel="alternate" hreflang="fr" href="${frPath}" />\n`;
      return html.replace('<!--@head-->', part('head', fr)).replace('<!--@header-->', header).replace('<!--@footer-->', part('footer', fr)).replace('</head>', alt + '</head>');
    },
  }],
});
