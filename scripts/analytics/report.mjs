#!/usr/bin/env node
/**
 * Aggregate report from the privacy-first measurement logs (V2.1.1).
 *   node scripts/analytics/report.mjs [--days 7] [--json out.json] < lines
 * Input: lines from /var/log/nginx/innoviaburst-{hits,leads,lead-fail}.log* — either the ib_metrics JSON format
 * ({"t","m","u"}) or the older combined format (only the timestamp and the request path are read; any IP address in
 * old lines is never parsed or output). Output: Markdown on stdout (aggregates only, no individual events).
 * Unavailable figures are written as "unavailable", never 0.
 */
import { readFileSync, writeFileSync } from "node:fs";

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const days = Number(arg("--days", 7));
const since = Date.now() - days * 864e5;
const MONTHS = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };

export function parseLine(line) {
  let t, u;
  const j = line.indexOf('{"t":');
  if (j >= 0) {
    try { const o = JSON.parse(line.slice(j)); t = Date.parse(o.t); u = o.u; } catch { return null; }
  } else {
    const m = /\[(\d{2})\/(\w{3})\/(\d{4}):(\d{2}):(\d{2}):(\d{2}) ([+-]\d{4})\] "(?:GET|POST) (\S+)/.exec(line);
    if (!m) return null;
    const off = (m[7][0] === "-" ? -1 : 1) * (Number(m[7].slice(1, 3)) * 60 + Number(m[7].slice(3))) * 6e4;
    t = Date.UTC(+m[3], MONTHS[m[2]], +m[1], +m[4], +m[5], +m[6]) - off; u = m[8];
  }
  if (!u || !Number.isFinite(t)) return null;
  const url = new URL(u, "https://x");
  const kind = { "/hit": "hit", "/lead-ok": "lead_ok", "/lead-fail": "lead_fail" }[url.pathname];
  if (!kind) return null;
  const q = Object.fromEntries(url.searchParams);
  const event = kind === "hit" ? q.e || "unknown" : kind;
  return { t, event, q };
}

export function aggregate(events) {
  const count = (pred = () => true) => events.filter(pred).length;
  const by = (list, key) => { const m = new Map(); for (const e of list) { const k = key(e) || "(none)"; m.set(k, (m.get(k) || 0) + 1); } return [...m].sort((a, b) => b[1] - a[1]); };
  const pv = events.filter((e) => e.event === "pageview");
  const visits = pv.filter((e) => e.q.v === "1");
  const starts = events.filter((e) => e.event === "form_start");
  const ok = events.filter((e) => e.event === "lead_ok");
  const fail = events.filter((e) => e.event === "lead_fail");
  const newFormat = (e) => "d" in e.q || "l" in e.q; // beacons from before V2.1.1 carry no source/device fields
  const rate = (a, b) => (b ? `${((100 * a) / b).toFixed(1)}%` : "unavailable");
  return {
    totals: {
      visits: visits.length, pageviews: pv.length, form_starts: starts.length, leads_ok: ok.length, lead_failures: fail.length,
      booking_opens: count((e) => e.event === "booking_open"), email_clicks: count((e) => e.event === "email_click"),
      // rates compare like with like: only enquiries measured since V2.1.1 (their visit was counted too)
      visit_to_lead: rate(ok.filter(newFormat).length, visits.length), start_to_lead: rate(ok.filter(newFormat).length, starts.length),
    },
    sources: by(visits, (e) => e.q.s),
    campaigns: by(visits.filter((e) => e.q.c), (e) => `${e.q.s} / ${e.q.m || "-"} / ${e.q.c}`),
    leads_by_source: by(ok.filter(newFormat), (e) => e.q.s),
    service_interest: by([...pv.filter((e) => /^\/(en|fr)\/(ai-ops-sprint|automation-build|mvp-launch|training|automations|capabilities|lp\/[\w-]+)$/.test(e.q.p || "")), ...pv.filter((e) => e.q.k)], (e) => e.q.k ? `goal=${e.q.k}` : e.q.p.replace(/^\/(en|fr)/, "")),
    leads_by_form: by(ok, (e) => `${e.q.f}${e.q.g ? ` (${e.q.g})` : ""}`),
    failure_reasons: by(fail, (e) => `${e.q.r} (${e.q.s})`),
    top_pages: by(pv, (e) => e.q.p).slice(0, 15),
    language: by(pv, (e) => e.q.l),
    device: by(pv, (e) => e.q.d),
  };
}

function markdown(r, from, to) {
  const table = (title, rows) => `\n### ${title}\n` + (rows.length ? `| | Count |\n|---|---|\n${rows.map(([k, v]) => `| ${String(k).replace(/\|/g, "/")} | ${v} |`).join("\n")}\n` : "unavailable (no events)\n");
  const t = r.totals;
  return `## InnoviaBurst site analytics, ${from} to ${to}\n
Privacy-first beacons (no cookies, no IP, no identifiers). Visits = entry page views from outside the site.\n
| Metric | Value |\n|---|---|
| Visits | ${t.visits} |\n| Page views | ${t.pageviews} |\n| Contact form starts | ${t.form_starts} |
| Successful enquiries | ${t.leads_ok} |\n| Submission failures | ${t.lead_failures} |
| Booking opens | ${t.booking_opens} |\n| Email link clicks | ${t.email_clicks} |
| Conversion, visit to enquiry | ${t.visit_to_lead} |\n| Conversion, form start to enquiry | ${t.start_to_lead} |
${table("Traffic sources (visits)", r.sources)}${table("Campaigns (source / medium / campaign)", r.campaigns)}${table("Enquiries by source", r.leads_by_source)}${table("Service interest (page views)", r.service_interest)}${table("Enquiries by form", r.leads_by_form)}${table("Failure reasons (status)", r.failure_reasons)}${table("Language", r.language)}${table("Device", r.device)}${table("Top pages", r.top_pages)}`;
}

if (process.argv[1] && process.argv[1].endsWith("report.mjs")) {
  const lines = readFileSync(0, "utf8").split(/\r?\n/);
  const events = lines.map(parseLine).filter((e) => e && e.t >= since);
  const r = aggregate(events);
  const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
  process.stdout.write(markdown(r, iso(since), iso(Date.now())));
  const out = arg("--json"); if (out) writeFileSync(out, JSON.stringify({ from: iso(since), to: iso(Date.now()), ...r }, null, 2));
}
