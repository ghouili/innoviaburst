// Baseline LH runner: node lhrun.mjs <outdir> <url>|<formFactor> ...
import fs from 'node:fs';
const N = 'file:///D:/InnoviaBurst/DEV/final%20version/v2.1/node_modules';
const { launch } = await import(N + '/chrome-launcher/dist/index.js');
const lighthouse = (await import(N + '/lighthouse/core/index.js')).default;
const desktopConfig = (await import(N + '/lighthouse/core/config/desktop-config.js')).default;
const [out, ...jobs] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const chrome = await launch({ chromePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  chromeFlags: ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--explicitly-allowed-ports=5060', ...(process.env.GPU === 'off' ? ['--disable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])] });
const rows = [];
for (const job of jobs) {
  const [url, ff] = job.split('|');
  const flags = { port: chrome.port, logLevel: 'error', output: 'json', onlyCategories: ['performance'] };
  const res = ff === 'desktop' ? await lighthouse(url, flags, desktopConfig) : await lighthouse(url, { ...flags, formFactor: 'mobile', screenEmulation: { mobile: true, width: 412, height: 823, deviceScaleFactor: 1.75, disabled: false } });
  const l = res.lhr, a = l.audits;
  const name = url.replace(/^https?:\/\//, '').replace(/[^a-z0-9]+/gi, '_') + '-' + ff + '-' + (process.env.GPU === 'off' ? 'nogpu' : 'swiftshader');
  fs.writeFileSync(`${out}/${name}.json`, JSON.stringify(l));
  const lcpEl = (a['lcp-breakdown-insight']?.details?.items || []).find((i) => i.type === 'node'); const phases = ((a['lcp-breakdown-insight']?.details?.items || []).find((i) => i.type === 'table')?.items || []).map((p) => p.subpart + ':' + Math.round(p.duration)).join(' ');
  const net = a['network-requests']?.details?.items || [];
  const pick = (re) => net.filter((r) => re.test(r.url)).map((r) => `${r.url.split('/').pop().split('?')[0]}:${Math.round((r.transferSize || 0) / 1024)}KB`);
  const total = Math.round((a['total-byte-weight']?.numericValue || 0) / 1024);
  rows.push({ url, ff, gpu: process.env.GPU === 'off' ? 'disable-gpu' : 'swiftshader', perf: Math.round(l.categories.performance.score * 100), FCP_s: +(a['first-contentful-paint'].numericValue / 1000).toFixed(2), LCP_s: +(a['largest-contentful-paint'].numericValue / 1000).toFixed(2), CLS: +a['cumulative-layout-shift'].numericValue.toFixed(3), TBT_ms: Math.round(a['total-blocking-time'].numericValue), SI_s: +(a['speed-index'].numericValue / 1000).toFixed(2), totalKB: total,
    phases, lcpEl: lcpEl ? `${lcpEl.selector} :: ${(lcpEl.snippet || '').slice(0, 140)}` : null,
    three: pick(/three|vendor|stage/i), glb: pick(/\.(glb|gltf|ktx2|drc)(\?|$)/i), poster: pick(/poster|hero.*\.(webp|avif|jpg|png)/i), runtimeError: l.runtimeError?.code || null, warnings: l.runWarnings });
  console.log(JSON.stringify(rows.at(-1)));
}
await chrome.kill();
fs.writeFileSync(`${out}/summary-${Date.now()}.json`, JSON.stringify(rows, null, 1));
