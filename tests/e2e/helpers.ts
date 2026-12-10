import type { Browser, BrowserContext, BrowserContextOptions, Page } from "@playwright/test";

export type Theme = "dark" | "light";
export type Locale = "en" | "fr";

export const CONSENT_KEY = "innoviaburst_cookie_consent";

export const RECAPTCHA_STUB = `(function () {
  var n = 0;
  window.grecaptcha = {
    render: function (el, o) {
      n++; var id = n, mode = window.__captchaMode || "auto";
      var b = document.createElement("button"); b.type = "button"; b.className = "stub-captcha"; b.textContent = "I am not a robot (test)";
      b.onclick = function () { o.callback("test-token-" + id); }; el.appendChild(b);
      if (mode === "auto") setTimeout(function () { o.callback("test-token-" + id); }, 50);
      if (mode === "expire") setTimeout(function () { o["expired-callback"] && o["expired-callback"](); }, 50);
      return id;
    },
    reset: function () {}, getResponse: function () { return ""; }
  };
  var m = /onload=([\\w$]+)/.exec((document.currentScript && document.currentScript.src) || "");
  if (m && window[m[1]]) setTimeout(window[m[1]], 0);
})();`;

/** V2 pages and their production paths (EN; FR is the same path under /fr/). */
export const V2_PAGES = ["/", "/works/", "/work/sabboura/", "/capabilities/", "/lab/", "/about/", "/contact/"];

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface CtxOptions extends BrowserContextOptions {
  theme?: Theme;
  /** true (default): store an "essential only" consent so the cookie card stays closed */
  consent?: boolean;
  /** abort every request that leaves localhost (fonts are self-hosted; EmailJS must never be reached) */
  offline?: boolean;
}

/** A browser context with a fixed theme and (by default) the cookie card already answered. */
export async function context(browser: Browser, opts: CtxOptions = {}): Promise<BrowserContext> {
  const { theme = "dark", consent = true, offline = true, ...rest } = opts;
  const w = rest.viewport?.width ?? 1440;
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    isMobile: w < 768,
    hasTouch: w < 1024,
    ...rest,
  });
  await ctx.addInitScript(
    ({ theme, consent, key }) => {
      try {
        localStorage.setItem("ib-theme", theme);
        if (consent)
          localStorage.setItem(
            key,
            JSON.stringify({
              preferences: { necessary: true, analytics: false, marketing: false, functional: false },
              timestamp: new Date().toISOString(),
              version: "1.0",
            }),
          );
      } catch {
        /* storage blocked: the page falls back to its defaults */
      }
    },
    { theme, consent, key: CONSENT_KEY },
  );
  if (offline) {
    await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (route) => route.abort());
    // Google's reCAPTCHA is never reached: a stub with the same API. window.__captchaMode (set per test):
    // "auto" (default) passes the check at once, "manual" waits for a click on the stub checkbox,
    // "expire" reports an expired token first; route the URL to abort() to simulate a blocked script.
    await ctx.route("https://www.google.com/recaptcha/api.js*", (route) => route.fulfill({ contentType: "text/javascript", body: RECAPTCHA_STUB }));
  }
  return ctx;
}

export async function open(browser: Browser, path: string, opts: CtxOptions = {}): Promise<Page> {
  const ctx = await context(browser, opts);
  const page = await ctx.newPage();
  await page.goto(path);
  return page;
}

/** Wait until the 3D stage is ready, skip the intro. */
export async function stageReady(page: Page) {
  await page.waitForFunction(() => (window as any).__lab?.ready, null, { timeout: 60_000 });
  await page.evaluate(() => (window as any).__lab.finishIntro());
}

/** Jump to a home chapter (0 hero ... 5 footer) and let the stage settle. */
export async function chapter(page: Page, c: number, settle = 900) {
  await page.evaluate((c) => (window as any).__lab.goto(c), c);
  await sleep(settle);
  await page.evaluate((c) => (window as any).__lab.goto(c), c);
  await sleep(150);
}

/**
 * Pixel truth for "is the sculpture drawn here": render a frame with and without the object
 * and return the bitmap difference mask as a per-row predicate. Works on every quality tier.
 */
export async function objectMask(page: Page) {
  const a = await page.screenshot();
  await page.evaluate(() => {
    const s = (window as any).__lab.stage();
    if (!s.__wrapped) {
      const apply = s.apply.bind(s);
      s.apply = (dt: number, t: number) => {
        apply(dt, t);
        if ((window as any).__hideObject) {
          s.place.visible = false;
          s.glow.visible = false;
          if (s.product) s.product.group.visible = false;
        }
      };
      s.__wrapped = true;
    }
    (window as any).__hideObject = true;
    s.active = true;
  });
  await sleep(300);
  const b = await page.screenshot();
  await page.evaluate(() => {
    (window as any).__hideObject = false;
    (window as any).__lab.stage().active = true;
  });
  return { a: a.toString("base64"), b: b.toString("base64") };
}

/** Share of each matched element's box that sits on sculpture pixels; returns the offenders. */
export async function textOnObject(page: Page, selector: string, max = 0.02) {
  const m = await objectMask(page);
  return page.evaluate(
    async ({ a, b, selector, max }) => {
      const load = async (x: string) => {
        const im = await createImageBitmap(await (await fetch("data:image/png;base64," + x)).blob());
        const c = new OffscreenCanvas(im.width, im.height).getContext("2d")!;
        c.drawImage(im, 0, 0);
        return c.getImageData(0, 0, im.width, im.height);
      };
      const A = await load(a), B = await load(b), W = A.width, H = A.height;
      const hit = (x: number, y: number) => {
        const j = (y * W + x) * 4;
        return Math.max(Math.abs(A.data[j] - B.data[j]), Math.abs(A.data[j + 1] - B.data[j + 1]), Math.abs(A.data[j + 2] - B.data[j + 2])) > 24;
      };
      const out: string[] = [];
      for (const el of Array.from(document.querySelectorAll(selector))) {
        const r = el.getBoundingClientRect();
        // effective visibility, including a parent's fade (test correction: the element's own opacity missed
        // statistics whose row had already faded out completely)
        let o = 1; for (let a: Element | null = el; a; a = a.parentElement) o *= +getComputedStyle(a).opacity;
        if (r.width < 2 || r.bottom < 0 || r.top > innerHeight || o < 0.05) continue;
        let n = 0, c = 0;
        for (let y = Math.max(0, r.top | 0); y < Math.min(H, r.bottom); y++)
          for (let x = Math.max(0, r.left | 0); x < Math.min(W, r.right); x++) { n++; c += +hit(x, y); }
        if (n && c / n > max) out.push(`${(el.textContent || "").trim().slice(0, 30)} (${Math.round((100 * c) / n)}%)`);
      }
      return out;
    },
    { ...m, selector, max },
  );
}

/** Topmost row (in CSS px) where the sculpture is drawn, or null when it is not on screen. */
export async function objectTop(page: Page) {
  const m = await objectMask(page);
  return page.evaluate(async ({ a, b }) => {
    const load = async (x: string) => {
      const im = await createImageBitmap(await (await fetch("data:image/png;base64," + x)).blob());
      const c = new OffscreenCanvas(im.width, im.height).getContext("2d")!;
      c.drawImage(im, 0, 0);
      return c.getImageData(0, 0, im.width, im.height);
    };
    const A = await load(a), B = await load(b);
    let count = 0;
    for (let i = 0; i < A.width * A.height; i++) {
      const j = i * 4;
      if (Math.abs(A.data[j] - B.data[j]) + Math.abs(A.data[j + 1] - B.data[j + 1]) + Math.abs(A.data[j + 2] - B.data[j + 2]) > 48) {
        // ignore isolated noise: need a few hits before calling it the object
        if (++count > 40) return Math.floor(i / A.width);
      }
    }
    return null;
  }, m);
}

/** Elements inside <main> whose right edge leaves the viewport (scrollWidth misses this: html uses overflow-x: clip). */
export async function offEdge(page: Page) {
  return page.evaluate(() => {
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll("main *"))) {
      const s = getComputedStyle(el);
      if (s.position === "fixed" || s.visibility === "hidden" || s.display === "none") continue;
      if (el.closest("[aria-hidden=true], .marquee, .mock, [role=img], .work-list .wf-shot, .sr-only, .skip")) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      // inside a deliberate horizontal scroller (tab strips): reachable by scrolling, not an overflow
      let scroller = false;
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const o = getComputedStyle(a).overflowX;
        if (o === "auto" || o === "scroll") { scroller = true; break; }
      }
      if (scroller) continue;
      if (r.right > innerWidth + 1 || r.left < -1) out.push(`${el.tagName.toLowerCase()}.${(el.className || "").toString().split(" ")[0]} [${Math.round(r.left)}..${Math.round(r.right)}]`);
    }
    return out.slice(0, 10);
  });
}
