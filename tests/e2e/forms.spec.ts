import { test, expect, type Page, type Route } from "@playwright/test";
import { context, sleep } from "./helpers";

// The contact intake. EmailJS is ALWAYS mocked: no test may reach the real service.
const EMAILJS = "**/api.emailjs.com/**";

async function fillIntake(page: Page, { goal = "automate", email = "ada@example.com", name = "Ada" } = {}) {
  await page.locator(`input[name=goal][data-key=${goal}]`).check();
  await page.locator("#next").click();
  await page.locator("textarea[name=idea]").fill("Connect our CRM to invoicing.");
  await page.locator("#next").click();
  await page.locator("input[name=timing]").first().check();
  await page.locator("#next").click();
  await page.locator("input[name=name]").fill(name);
  await page.locator("input[name=email]").fill(email);
  await page.locator("#next").click();
}

async function intake(browser: any, handler: (r: Route) => Promise<void> | void, path = "/en/contact/") {
  const ctx = await context(browser);
  const calls: string[] = [];
  const beacons: string[] = [];
  const conversions: string[] = [];
  await ctx.route(EMAILJS, async (r) => { calls.push(r.request().url()); await handler(r); });
  await ctx.route("**/lead-fail*", (r) => { beacons.push(r.request().url()); return r.fulfill({ status: 204 }); });
  await ctx.route("**/lead-ok*", (r) => { conversions.push(r.request().url()); return r.fulfill({ status: 204 }); });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(path);
  return { ctx, page, calls, beacons, conversions, errors };
}

const ok = (r: Route) => r.fulfill({ status: 200, body: "OK", headers: { "access-control-allow-origin": "*" } });

test("FORM baseline: a complete brief is sent once and confirmed", async ({ browser }) => {
  const { page, calls, conversions, beacons } = await intake(browser, ok);
  await fillIntake(page);
  await expect(page.locator("#submit")).toBeVisible();
  await page.locator("#submit").click();
  await expect(page.locator("#done")).toBeVisible();
  expect(calls).toHaveLength(1);
  // one privacy-first conversion beacon: the chosen intent and the page, nothing the visitor typed
  await expect.poll(() => conversions.length).toBe(1);
  const q = new URL(conversions[0]).searchParams;
  expect([q.get("f"), q.get("g")]).toEqual(["intake", "automate"]);
  expect(q.get("p")).toMatch(/^\/en\/contact\/?$/); // canonical form has no final slash (nginx 301s /x/ -> /x)
  expect(conversions[0]).not.toMatch(/ada|example\.com|CRM/i);
  expect(beacons).toHaveLength(0);
});

test("FORM-2 a send that hangs gives up within 16 s and offers email", async ({ browser }) => {
  const { page } = await intake(browser, async (r) => { await sleep(25_000); await ok(r).catch(() => {}); });
  await fillIntake(page);
  const t0 = Date.now();
  await page.locator("#submit").click();
  await expect(page.locator("#err")).not.toBeEmpty({ timeout: 16_000 });
  expect(Date.now() - t0).toBeLessThan(16_500);
  await expect(page.locator("#send")).toBeVisible();
});

test("FORM-1 every failed send is reported to our own server (no third party)", async ({ browser }) => {
  const { page, beacons } = await intake(browser, (r) => r.fulfill({ status: 500, body: "boom", headers: { "access-control-allow-origin": "*" } }));
  await fillIntake(page);
  await page.locator("#submit").click();
  await expect(page.locator("#err")).not.toBeEmpty();
  await expect.poll(() => beacons.length).toBe(1);
  expect(beacons[0]).toMatch(/\/lead-fail\?/);
  expect(new URL(beacons[0]).searchParams.get("s")).toBe("500");
  // the beacon carries no personal data
  expect(beacons[0]).not.toContain("ada");
});

test("FORM-1 a second send right after a successful one is not sent again", async ({ browser }) => {
  const { page, calls } = await intake(browser, ok);
  await fillIntake(page);
  await page.locator("#submit").click();
  await expect(page.locator("#done")).toBeVisible();
  await page.goto("/en/contact/");
  await fillIntake(page, { email: "ada2@example.com" });
  await page.locator("#submit").click();
  await expect(page.locator("#err")).not.toBeEmpty();
  expect(calls).toHaveLength(1);
});

test("FORM-3 focus is never lost: Review focuses Send, a failure focuses the email fallback", async ({ browser }) => {
  const { page } = await intake(browser, (r) => r.fulfill({ status: 500, body: "x", headers: { "access-control-allow-origin": "*" } }));
  await fillIntake(page);
  expect(await page.evaluate(() => document.activeElement?.id)).toBe("submit");
  await page.locator("#submit").click();
  await expect(page.locator("#err")).not.toBeEmpty();
  expect(await page.evaluate(() => document.activeElement?.id)).toBe("send");
});

test("FORM-4 a malformed ?goal= does not break the form; known goals are preselected", async ({ browser }) => {
  const { page, errors } = await intake(browser, ok, '/en/contact/?goal=%22]');
  await page.locator("input[name=goal]").first().check();
  await page.locator("#next").click();
  await expect(page.locator("textarea[name=idea]")).toBeVisible();
  expect(errors).toEqual([]);
  for (const g of ["automate", "product", "web", "mobile", "integrate", "consulting"]) {
    await page.goto(`/fr/contact/?goal=${g}`);
    await expect(page.locator(`input[name=goal][data-key=${g}]`)).toBeChecked();
  }
});

test("FORM-7/8 fields are bounded and malformed emails are refused", async ({ browser }) => {
  const { page, calls } = await intake(browser, ok);
  for (const [n, max] of [["name", 120], ["email", 254], ["company", 120]] as const) {
    await expect(page.locator(`input[name=${n}]`)).toHaveAttribute("maxlength", String(max));
  }
  for (const bad of ["a@b..c", "<x>@y.z", "a@b.c,d", "a b@c.de"]) {
    // answers survive a reload by design: start each attempt from a clean form
    await page.evaluate(() => sessionStorage.clear());
    await page.goto("/en/contact/");
    await fillIntake(page, { email: bad });
    await expect(page.locator("#err"), bad).not.toBeEmpty();
    await expect(page.locator("#submit")).toBeHidden();
  }
  expect(calls).toHaveLength(0);
});

test("FORM-8 names cannot inject markup into the email subject", async ({ browser }) => {
  let body = "";
  const { page } = await intake(browser, (r) => { body = r.request().postData() || ""; return ok(r); });
  await fillIntake(page, { name: "<b>Bold</b><img src=x onerror=alert(1)>" });
  await page.locator("#submit").click();
  await expect(page.locator("#done")).toBeVisible();
  const params = JSON.parse(body).template_params;
  expect(params.subject).not.toMatch(/[<>]/);
  expect(params.from_name).not.toMatch(/[<>]/);
});

test("FORM-9 submitting the review step programmatically never fakes a success", async ({ browser }) => {
  const { page, calls } = await intake(browser, ok);
  await fillIntake(page);
  await page.evaluate(() => (document.getElementById("intake") as HTMLFormElement).requestSubmit());
  await sleep(500);
  await expect(page.locator("#done")).toBeHidden();
  expect(calls).toHaveLength(0);
});

test("FORM-10 French leads arrive with a French subject", async ({ browser }) => {
  let body = "";
  const { page } = await intake(browser, (r) => { body = r.request().postData() || ""; return ok(r); }, "/fr/contact/");
  await fillIntake(page);
  await page.locator("#submit").click();
  await expect(page.locator("#done")).toBeVisible();
  expect(JSON.parse(body).template_params.subject).toMatch(/^Nouvelle demande/);
});

test("FORM-6 the React MVP landing-page form fails visibly with an email fallback", async ({ browser }) => {
  const ctx = await context(browser);
  await ctx.route(EMAILJS, (r) => r.fulfill({ status: 500, body: "x", headers: { "access-control-allow-origin": "*" } }));
  const page = await ctx.newPage();
  await page.goto("/en/lp/mvp");
  const form = page.locator("form").filter({ has: page.locator("input[type=email]") }).first();
  await form.scrollIntoViewIfNeeded();
  for (const input of await form.locator("input:not([type=hidden]):not([tabindex='-1']), textarea").all()) {
    const type = await input.getAttribute("type");
    if (type === "checkbox" || type === "radio") continue;
    await input.fill(type === "email" ? "ada@example.com" : "Ada Lovelace test");
  }
  await form.locator("button[type=submit]").click();
  await expect(page.locator('[role=alert] a[href^="mailto:"]').first()).toBeVisible();
});

test("FORM-11 the email subject fits the template's 70-character limit, even with a long name", async ({ browser }) => {
  let body = "";
  const { page } = await intake(browser, (r) => { body = r.request().postData() || ""; return ok(r); });
  await fillIntake(page, { name: "Anne-Marie Dupont-Lefebvre de la Tour d'Auvergne, Directrice des Opérations" });
  await page.locator("#submit").click();
  await expect(page.locator("#done")).toBeVisible();
  const subject = JSON.parse(body).template_params.subject as string;
  expect(subject.length).toBeLessThanOrEqual(70);
  expect(subject.startsWith("New scope request: Anne-Marie")).toBe(true);
});
