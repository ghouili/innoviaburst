#!/usr/bin/env node
/**
 * Controlled REAL delivery test of the contact form. Sends exactly ONE clearly labelled test brief through the
 * real form and the real EmailJS service, then reports what happened. It does nothing without --confirm.
 *
 *   node scripts/lead-delivery-test.mjs <site-url> <reply-to-email> --confirm
 *   e.g. node scripts/lead-delivery-test.mjs https://innoviaburst.com you@yourdomain.com --confirm
 *
 * - Uses one EmailJS send from the free monthly quota (200).
 * - Run it against the live site after deploy: EmailJS only accepts requests from the domains allowed in its
 *   dashboard, so a run from localhost is expected to be refused (that refusal is itself a useful check of the
 *   allowlist).
 * - Then check: the brief arrives in contact@innoviaburst.com (inbox, not spam), Reply goes to <reply-to-email>,
 *   the subject starts "New scope request: V2.1 delivery test", and one line appears in
 *   /var/log/nginx/innoviaburst-leads.log on the server.
 */
import { chromium } from "@playwright/test";

const [site, replyTo] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
if (!process.argv.includes("--confirm") || !site || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(replyTo || "")) {
  console.error("Refusing to send. Usage: node scripts/lead-delivery-test.mjs <site-url> <reply-to-email> --confirm");
  process.exit(2);
}
const base = site.replace(/\/$/, "");
const browser = await chromium.launch();
const ctx = await browser.newContext();
await ctx.addInitScript(() => {
  try { localStorage.setItem("innoviaburst_cookie_consent", JSON.stringify({ preferences: { necessary: true, analytics: false, marketing: false, functional: false }, timestamp: new Date().toISOString(), version: "1.0" })); } catch {}
});
const page = await ctx.newPage();
const log = [];
page.on("response", (r) => { if (/api\.emailjs\.com|\/lead-(ok|fail)/.test(r.url())) log.push(`${r.status()} ${r.request().method()} ${r.url().split("?")[0]}`); });
await page.goto(`${base}/en/contact/?goal=consulting`);
// the current production form (before V2.1) has no "consulting" intent: then take the first option
if (!(await page.locator("input[name=goal]:checked").count())) await page.locator("input[name=goal]").first().check();
await page.locator("#next").click();
await page.locator("textarea[name=idea]").fill("V2.1 delivery test, sent on purpose by the site owner. Please ignore; no reply needed.");
await page.locator("#next").click();
await page.locator("input[name=timing][value='Just exploring']").check();
await page.locator("#next").click();
await page.locator("input[name=name]").fill("V2.1 delivery test");
await page.locator("input[name=email]").fill(replyTo);
await page.locator("input[name=company]").fill("InnoviaBurst (internal test)");
await page.locator("#next").click();
await page.locator("#submit").click();
const outcome = await Promise.race([
  page.locator("#done").waitFor({ state: "visible", timeout: 20000 }).then(() => "SENT: the page shows the confirmation"),
  page.locator("#err:not(:empty)").waitFor({ timeout: 20000 }).then(async () => `NOT SENT: ${await page.locator("#err").textContent()}`),
]).catch(() => "UNKNOWN: no confirmation and no error within 20 s");
await page.waitForTimeout(1500);
console.log(outcome);
for (const l of log) console.log("  " + l);
console.log("\nNow check the inbox (not spam), the Reply-To, and the server's innoviaburst-leads.log.");
await browser.close();
