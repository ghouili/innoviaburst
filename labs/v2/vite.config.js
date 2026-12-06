// Multi-page V2 lab. Shared head, header and footer are injected at build time from /partials,
// so every page ships complete static HTML (no client-side templating).
import { defineConfig } from 'vite';
import { readFileSync } from 'fs';
import { resolve } from 'path';
const part = (n) => readFileSync(resolve(__dirname, 'partials', n + '.html'), 'utf8');
const pages = { main: 'index.html', work: 'work/index.html', sabboura: 'work/sabboura/index.html', capabilities: 'capabilities/index.html', lab: 'lab/index.html', about: 'about/index.html', contact: 'contact/index.html' };
export default defineConfig({
  build: { rollupOptions: { input: Object.fromEntries(Object.entries(pages).map(([k, v]) => [k, resolve(__dirname, v)])) } },
  plugins: [{
    name: 'ib-partials',
    transformIndexHtml(html) {
      const active = (html.match(/<body[^>]*data-page="([^"]+)"/) || [])[1];
      let header = part('header');
      if (active) header = header.replace(`data-nav="${active}"`, `data-nav="${active}" aria-current="page"`);
      return html.replace('<!--@head-->', part('head')).replace('<!--@header-->', header).replace('<!--@footer-->', part('footer'));
    },
  }],
});
