# V2.1 release progress

**Updated:** 2026-12-10
- **Pull request:** https://github.com/ghouili/innoviaburst/pull/1, branch `v2.1/phase1-stabilization`
- **Production:** `0495bb8`, backed up on `legacy/production-before-v2.1`

## Status by priority

| # | Priority | Status | Evidence |
|---|---|---|---|
| 1 | IDM download window | **Fixed in code (`62bfd6f`). Needs one server change on the VPS** (script ready; this workstation has no SSH access to it). Not reproducible here: IDM is not installed on this workstation. | §1 |
| 2 | Final CI | **Green on `215f35b`: 102 passed, no retries** | §2 |
| 3 | Real contact delivery | **One real test sent 2026-12-10** via the live form (authorized): EmailJS `200`, confirmation shown. **Receipt not yet confirmed by you.** | §3 |
| 4 | Deploy | Waiting on 1 (server change), 3 (test) and your final approval | §4 |
| 5 | Live verification | After deploy | `RELEASE_CHECKLIST.md` C |
| 6 | Client acquisition | After live verification | — |

## 1. IDM download window

**Cause** (production headers, 2026-12-10):
- `GET /models/burst-1.web.glb` → `200`, `Content-Type: application/octet-stream`, `Cache-Control: no-cache`, `cf-cache-status: DYNAMIC`.
- Download managers (IDM) take over requests that look like file downloads: a generic `application/octet-stream` type and/or a binary file extension.
- The repo's nginx config already declared `model/gltf-binary` for `/models/`, but **the live VPS config predates it**. `deploy.sh` never installs nginx config. The same gap means the model was never browser-cached.

**Fix** (`62bfd6f`):
- **Extensionless URLs:** the models load from `/models/burst-1` (and `-2`, `-3`). The preload hint and the three.js loader are updated.
- **Content type:** nginx serves every `/models/` file as `model/gltf-binary`, `Cache-Control: public, max-age=604800`.
- **Unchanged:** sculpture, loader, animation, fallbacks, file sizes.
- **Local parity:** the preview server mirrors the rule.

**Tests:**
- The model request has no extension, is `model/gltf-binary`, returns 200, and the stage reaches ready (not `no-webgl`/`stage-failed`).
- The nginx rule must stay in the config.

**Server change** (required; this workstation's keys are refused by `root@82.165.222.182`). On the VPS, as root:
```
curl -fsSLo /tmp/apply-nginx-v2.1.sh https://raw.githubusercontent.com/ghouili/innoviaburst/v2.1/phase1-stabilization/scripts/server/apply-nginx-v2.1.sh
sudo bash /tmp/apply-nginx-v2.1.sh            # dry run: prints the diff, changes nothing
sudo bash /tmp/apply-nginx-v2.1.sh --apply    # backup, insert, nginx -t (auto-restore on failure), reload, header check
```
- **Repo access:** if the repository is private, copy the file from the pull request instead.
- **Script behaviour (verified on simulated configs):** adds only the missing `/models/`, `/lead-ok` and `/lead-fail` blocks to the HTTPS server block, and skips blocks that exist.
- **Order:** it can be applied **before** the deploy. It only changes how `/models/` files are typed and cached; today's `.glb` model then also stops triggering IDM.

**Verification after both are live:**
- `curl -sI https://innoviaburst.com/models/burst-1` returns `200`, `content-type: model/gltf-binary`, `cache-control: public, max-age=604800`.
- On your IDM workstation, open https://innoviaburst.com/en/: no download window, and the sculpture appears.

## 2. CI (GitHub, Linux; deploy job skipped on this branch by design)

| Commit | Result |
|---|---|
| `ea59b45` | 93 passed, 1 flaky, 1 failed (French cookie banner at 1024 px: fixed in the product, `2428981`) |
| `2428981` | green, 94 passed, 2 flaky (test waits; fixed in `3a2ae4b`) |
| `3a2ae4b` | **green, 96 passed, no retries** |
| `8311af5` | green, 98 passed, 1 flaky (WGL-7 test wait; fixed in `4566976`) |
| `4566976` | green (run 48492726867) |
| `4b4a1d2` | **green, 101 passed, no retries** (run 48494890987), including both IDM tests |
| `a241d02` | contact@ standardization + nginx script: 101 passed, 1 failed (RM-2 precondition on a slow runner) |
| `21f34b0`, `9e9d704` | green with 1 flaky (RM-2 timing on CPU rendering), see `TEST_NOTES.md` |
| `215f35b` | **green, 102 passed, no retries** (run 48518551052) |

Local final-build results (99/99), checks, links (1,748, 0 problems), SEO 38/38, axe 0 violations: `RELEASE_REPORT.md` §3.

## 3. Real contact delivery

**Verified without sending anything:**
- **Inbox:** `contact@innoviaburst.com` has MX records at Zoho (`mx.zoho.com`, `mx2`, `mx3`) and SPF `include:zohomail.com`. There is no DMARC record (optional, free).
- **One public address everywhere:** `contact@innoviaburst.com` (standardized 2026-12-10 from `hello@`, which was not a real mailbox). `walid.ghouili@` is reserved for direct correspondence. A test fails if `hello@` reappears on any page.
- **Every form's failure path ends in an email fallback (mocked tests):**
  - V2 contact: success, 400, 429, 500, network error, 15 s timeout, resend guard, malformed intent, no-JS email route.
  - React MVP landing page and Training: persistent notice with a pre-filled mailto, plus a honeypot.
- **Lead measurement:** `/lead-ok` carries form, intent, page and referring host. `/lead-fail` carries reason, status, form and page. Tests assert no name, email or message text is sent. No cookie, storage or third party.

**Cannot be verified from here:** the EmailJS dashboard (allowed domains, template fields, sending service, quota). It needs your login; the steps are in `RELEASE_CHECKLIST.md` A1.

**Done (authorized):** one real test, reply-to `contact@innoviaburst.com`. EmailJS returned `200` from the live domain, so the allowlist, keys, service and template work. **Waiting:** which mailbox received it, inbox or spam, and whether Reply goes to `contact@`. If nothing arrived, the template's To address is probably `hello@`, which is not a mailbox: set it to `contact@innoviaburst.com` in the EmailJS dashboard and send one more test. Original plan for reference: one real test, run today on the **current live site**. It uses the same EmailJS service, template and keys as V2.1, so it proves the domain allowlist, the template and the mailbox **before** deploying:
```
node scripts/lead-delivery-test.mjs https://innoviaburst.com <your-reply-to-address> --confirm
```
- **What it sends:** exactly one brief, named "V2.1 delivery test", with a note to ignore it.
- **Pass criteria:**
  - The script prints `SENT`, with `200` from `api.emailjs.com`.
  - **You confirm** the email arrived in the `contact@innoviaburst.com` inbox (not spam), and Reply goes to your address.

## 4. Deployment readiness
- **Backup branch:** `legacy/production-before-v2.1` = `0495bb8`, on GitHub.
- **Rollback:** `git revert -m 1 <merge>` on `production`, then push. The nginx additions stay harmless. Details in `RELEASE_CHECKLIST.md` D.
- **VPS changes:** exactly the nginx script in §1. No other server change: the Node, Python and pm2 requirements are unchanged from 0495bb8.
- **Public address:** standardized to `contact@innoviaburst.com` (`a241d02`).
- **Server identity:** `82.165.222.182` (this workstation's SSH alias) is **not** the InnoviaBurst origin. With SNI `innoviaburst.com` it serves a Plesk default certificate and returns 404 for `/en/`. The origin is known only to the deploy job's `SSH_HOST` secret.
- **nginx change through the existing pipeline (`1110625`):**
  - Every deploy prints a dry-run diff and whether the deploy user can apply it (yes/NO, no secrets).
  - It applies on a manual run with `apply_nginx`, and targets exactly the `innoviaburst.com` HTTPS server block.
  - No new SSH credentials. The temporary workstation key was never installed and has been deleted.
  - `apply-nginx-v2.1.sh` SHA-256 at `1110625`: `6ea53c3308b80f0a331834cfafee17f51ba25a8bdb2f2c87cec60db1f6de3638`.
- **GO/NO-GO (2026-12-10): GO for deploy, conditional on:**
  1. The authorized real test arriving in the inbox (§3).
  2. The nginx script applied on the VPS (§1). Without it the site still works, but the IDM window stays and leads are not logged.
  3. Your final approval to merge.
