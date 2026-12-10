# EmailJS integration: V2.1.1 (workstream A, security and email reliability)

**Branch:** `v2.1.1/email-security`, from production `9a3ea23`.
**Background:** `D:\InnoviaBurst\DEV\emailjs\EMAILJS-HANDOVER.md`.

| Item | ID |
|---|---|
| Sending service | `service_tjkblui` (Gmail) |
| T01, internal enquiry | `template_5de0d19`, live |
| T02, customer acknowledgement | `template_vjgbcsr`, not linked |

## 1. What the website now does (code, this branch)

| Area | Change | Files |
|---|---|---|
| Human check | Every enquiry flow passes a reCAPTCHA v2 checkbox, in an accessible dialog, just before sending. Google's script loads **only at that moment** (never on page load), in the page language and theme. The token goes to EmailJS as `g-recaptcha-response`. | `labs/v2/src/human-check.js`, `src/lib/human-check.ts` |
| Coverage | All 8 call sites share one send path: V2 contact, BookingModal, RequestModal, MVP landing page, Training, newsletter (hook), Resources (two forms). | `labs/v2/src/submit-lead.js`, `src/lib/submit-lead.ts` |
| Failure states | The visitor cancels → nothing sent, says so, retry possible. The script is blocked, offline or times out (15 s) → nothing sent; the email fallback `contact@innoviaburst.com` is offered and focused. The token expires → the dialog says so, and the visitor ticks again. | same |
| Duplicates | No second send within 30 s of a success, in **both** stacks (React gained it). Failures can always be retried. A send already in progress cannot be doubled (buttons disabled; one dialog at a time). | same |
| Payload (T01-compatible) | Unchanged: `subject` (≤ 70 characters), `from_name`, `reply_to`, `lead_type`, `message`. **Added:** `lang_fr`, `lang_en` (`"1"`/`""`), `request_topic`, `request_key`, `company`, `timeline`, `page`, `submitted_at` (ISO), `reference` (`IB-YYMMDD-XXXXX`), `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `referrer` (host only), `landing_page`. | same |
| Attribution | First page of the visit: the `utm_*` parameters and the referring **host** go into `sessionStorage` (this tab only), and are read only when an enquiry is sent. Never personal data, never in analytics. | `labs/v2/src/attribution.js`, `src/lib/attribution.ts` |
| Limits | Name and company 120, email 254, idea 1200 (V2). The payload fields above are capped. Markup is stripped from the subject and sender name. The honeypot is kept. | |
| CSP (repo nginx) | `script-src` and `connect-src` gain `https://www.google.com/recaptcha/` (+ `https://www.gstatic.com/recaptcha/` for scripts); `frame-src` allows the reCAPTCHA frames. **The live server sends no CSP today** (older config); this keeps the repo config correct for when it is applied. | `nginx.prod.conf` |
| Disclosures | Privacy ("What data we collect: Spam protection"), Cookies (`_GRECAPTCHA`, set only when a form is sent), Sub-processors (Google reCAPTCHA), in EN and FR. | `src/i18n/*.json`, `CookiesPage.tsx`, `SubprocessorsPage.tsx` |
| Key | Public site key `VITE_RECAPTCHA_SITE_KEY` in `.env` (public by design). **The secret key is never in the repository**; it goes only into EmailJS. | `.env` |

**Tests** (mocked: no request to Google or EmailJS):
- CAPTCHA-1: token and full payload; Google is not requested before the send.
- CAPTCHA-2: blocked script → fallback.
- CAPTCHA-3: cancel → retry.
- CAPTCHA-4: expiry → retry.
- CAPTCHA-5: French check and `lang_fr`.
- CAPTCHA-6: a React form carries the token.
- All existing form tests pass through the stub.

## 2. Mandatory deployment order (do not reorder)

1. Merge and deploy this branch: the frontend sends tokens. Enforcement is still **off**, so nothing changes for visitors.
2. Verify on the live site that sends now carry `g-recaptcha-response`. Check with the browser devtools Network tab on `api.emailjs.com`. **No real email is needed for this check:** cancel the dialog, or inspect a test send that is already authorized.
3. **EmailJS dashboard** (Claude Desktop or the owner): T01 `template_5de0d19` → Settings → tick **Enable reCAPTCHA V2 verification** → paste the **secret** key → Save.
4. **Tests needing approval:**
   1. One legitimate EN enquiry and one FR enquiry through the website. They must arrive.
   2. One direct API call without a token. It must be refused. This is a curl to `api.emailjs.com` with the public IDs and no token; expect an error status, and no email.
5. Confirm inbox delivery with the owner. **HTTP 200 alone is not proof.**

**If step 3 happens before step 1 is live, every enquiry fails.** Rollback for step 3 is to untick the box.

## 3. Dual delivery (contact@ + walid.ghouili@)

The owner's request: T01 **To** `contact@innoviaburst.com`, **BCC** `walid.ghouili@innoviaburst.com`, **Reply-To** `{{reply_to}}`. Both addresses are fixed in the template, never variables. That makes one EmailJS request, so one quota unit.

**Duplicate risk to settle first:**
- If Zoho already forwards `contact@` → `walid.ghouili@`, or `walid.ghouili@` is an alias or group member of `contact@`, the BCC doubles every form enquiry.
- Check in Zoho Mail Admin → Users/Groups and in `contact@`'s mail settings → Forwarding.
  - **Forwarding exists:** do **not** add the BCC.
  - **No forwarding:** adding the BCC covers **form** enquiries only. Mail written directly to `contact@` still reaches only `contact@`.
- To make both direct and form mail reach both addresses with no duplicates, use **one** mechanism: a Zoho forwarding rule `contact@` → `walid.ghouili@` (keep a copy), and **no** BCC in T01.

**Recommendation:** the Zoho forward, because it covers direct email too and EmailJS needs no change. Otherwise the BCC, as the owner asked. Pick one, not both.

## 4. T02 (customer acknowledgement): abuse protection

- **Exposure:** T02 is "not linked", but any client that knows the service ID, the template ID and the public key can call it directly through the EmailJS REST API. The template ID is not in the site bundle, but it must not be treated as secret. Its **To** is `{{reply_to}}`, so today a direct call could make the Gmail account email any address.
- **Do now (dashboard):** set T02 **To** to `contact@innoviaburst.com` (fixed) until protection is in place, **and** tick **Enable reCAPTCHA V2 verification** on T02 with the same secret. Then a direct call needs a valid token, and even then can only reach our own inbox.
- **Before enabling acknowledgements (owner approval required):**
  1. T01 enforcement live and verified (§2).
  2. Domain allowlist: Account → Security → Domains: `https://innoviaburst.com`. It is a supplementary check only; the origin can be faked outside browsers.
  3. Restore T02 **To** = `{{reply_to}}`, with reCAPTCHA **on**.
  4. Link T02 as T01's auto-reply.
  5. Test one FR and one EN enquiry: the acknowledgement arrives in the right language, its Reply-To is `contact@`, and it contains no project text.
- **Quota:** with T02 linked, each enquiry costs 2 of the 200 free requests a month, about 100 enquiries. Watch EmailJS → Statistics weekly.
- **Kill switch:** T01 → Auto-Reply → None (immediate).

## 5. What a token does and does not protect

- **reCAPTCHA enforcement in EmailJS** is the only **server-side** control on the Free plan.
- **Supplementary only:** the honeypot, the 30 s resend guard, the field limits and the domain allowlist. They run in the browser or depend on headers a script can set.
- **Mitigations:** the T01 recipient is fixed, so it cannot be used to mail third parties. Quota exhaustion is the remaining risk, and is watched through `/lead-fail` and EmailJS Statistics.
