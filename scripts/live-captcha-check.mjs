#!/usr/bin/env node
/**
 * No-send live check of the human check (reCAPTCHA v2) on the production contact form, EN and FR.
 * EmailJS is blocked in this browser, so nothing can be sent. Verifies: Google's script is NOT requested on page
 * load, IS requested when Send is pressed, the dialog opens in the page language with the reCAPTCHA iframe, and
 * cancelling sends nothing and says so.
 *   node scripts/live-captcha-check.mjs [base]
 */
import { chromium } from "@playwright/test";
const base = (process.argv[2] || "https://innoviaburst.com").replace(/\/$/, "");
const b = await chromium.launch();
let bad = 0;
for (const loc of ["en", "fr"]) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem("innoviaburst_cookie_consent", JSON.stringify({ preferences: { necessary: true, analytics: false, marketing: false, functional: false }, timestamp: new Date().toISOString(), version: "1.0" })); } catch {} });
  const emailjs = [], google = [];
  await ctx.route("**/api.emailjs.com/**", (r) => { emailjs.push(r.request().url()); return r.abort(); });
  const page = await ctx.newPage();
  page.on("request", (r) => { if (/google\.com\/recaptcha|gstatic\.com\/recaptcha/.test(r.url())) google.push(r.url()); });
  await page.goto(`${base}/${loc}/contact?goal=consulting`, { waitUntil: "load" });
  await page.waitForTimeout(1500);
  const onLoad = google.length;
  await page.locator("#next").click();
  await page.locator("textarea[name=idea]").fill("Live no-send check");
  await page.locator("#next").click();
  await page.locator("input[name=timing]").first().check();
  await page.locator("#next").click();
  await page.locator("input[name=name]").fill("Live check");
  await page.locator("input[name=email]").fill("check@example.com");
  await page.locator("#next").click();
  await page.locator("#submit").click();
  const dlg = page.locator("dialog.human-check");
  const opened = await dlg.waitFor({ timeout: 10000 }).then(() => true).catch(() => false);
  const title = opened ? (await dlg.locator("h2").textContent()) : "";
  const iframe = opened ? await dlg.locator("iframe[src*='recaptcha']").waitFor({ timeout: 20000 }).then(() => true).catch(() => false) : false;
  if (opened) await dlg.locator("button#hc-cancel").click();
  await page.waitForTimeout(800);
  const err = await page.locator("#err").textContent();
  const ok = onLoad === 0 && google.length > 0 && opened && iframe && emailjs.length === 0 && /Nothing was sent|Rien n/.test(err || "");
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "FAIL"} ${loc}: google requests on load=${onLoad}, after send=${google.length}; dialog="${title}"; recaptcha iframe=${iframe}; emailjs calls=${emailjs.length}; message="${(err || "").slice(0, 60)}"`);
  await ctx.close();
}
await b.close();
process.exit(bad ? 1 : 0);
