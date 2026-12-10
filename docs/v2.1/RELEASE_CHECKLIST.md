# V2.1 release checklist

Work through these in order. Nothing here needs code or a paid service. The merge into `production` is the only step that deploys.

- **Pull request:** https://github.com/ghouili/innoviaburst/pull/1
- **Backup of current production:** `legacy/production-before-v2.1` (= `0495bb8`)

## A. EmailJS delivery verification

### A1. Dashboard checks (before merging; no email sent)
In https://dashboard.emailjs.com (your account):

- [ ] **Account security settings, allowed domains/origins list** (the exact menu name may differ): only `innoviaburst.com` (and `www.innoviaburst.com` if used) are allowed. This stops other sites from using your public key.
- [ ] **Email Templates → the template used by the site:**
  - [ ] **To Email:** `contact@innoviaburst.com`.
  - [ ] **Reply To:** `{{reply_to}}`, so pressing Reply answers the visitor.
  - [ ] **Subject:** `{{subject}}`.
  - [ ] **Content:** uses `{{from_name}}`, `{{lead_type}}`, `{{message}}` in **double** braces. Triple braces `{{{ }}}` insert raw HTML; avoid them.
- [ ] **Email Services:** note which service the template sends through.
  - [ ] If it is **your Zoho account** (SMTP `smtp.zoho.com`), SPF already covers it (`include:zohomail.com`). Nothing to do.
  - [ ] If it is the **EmailJS default / Gmail / other** sender, connect a Zoho service instead (free). Otherwise lead notifications can land in spam.
- [ ] **Usage:** check the month's count against the 200 free sends. Newsletter sign-ups use the same quota.

### A2. One real test send (after deploy, with your approval)
The script sends exactly one labelled brief through the real form and refuses without `--confirm`:
```
cd "D:\InnoviaBurst\DEV\final version\v2.1"
node scripts/lead-delivery-test.mjs https://innoviaburst.com <your-reply-to-address> --confirm
```
- [ ] **Script output:** `SENT: the page shows the confirmation`, plus a `200` from `api.emailjs.com` and a `204` from `/lead-ok`.
- [ ] **Inbox:** the brief arrives in `contact@innoviaburst.com`, in the **inbox**, not spam.
- [ ] **Subject:** starts `New scope request: V2.1 delivery test`.
- [ ] **Reply:** pressing Reply addresses `<your-reply-to-address>`.
- [ ] **Server log:** `tail -n 3 /var/log/nginx/innoviaburst-leads.log` shows one line with `f=intake&g=consulting`.
- [ ] **If it says NOT SENT:** recheck A1 (domains, service), then `tail /var/log/nginx/innoviaburst-lead-fail.log`.

Manual alternative, no script: open `https://innoviaburst.com/en/contact?goal=consulting`, enter "V2.1 delivery test" as the name and your own address, send once, then make the same checks.

## A3. nginx change through the existing deploy pipeline (no new SSH credentials)
The GitHub deploy job already reaches the server as the deploy user, with its secrets kept inside GitHub. From V2.1
on, every deploy run also does the following (`deploy.sh`, after the site is live; it can never fail or undo the
deploy):

1. Runs `scripts/server/apply-nginx-v2.1.sh` in **dry-run** mode against the live config and prints the diff in the
   Actions log.
   - It targets exactly the `innoviaburst.com` HTTPS server block (`listen 443` + `server_name … innoviaburst.com`).
   - It refuses when there is none, or more than one, across the enabled configs.
2. Logs `this deploy can apply it without a password: yes|NO`. It does not print the username, the host or any
   secret.
3. Applies only when asked: run the **Deploy InnoviaBurst (Production)** workflow manually on `production`, with
   **apply_nginx** ticked (`gh workflow run deploy.yml --ref production -f apply_nginx=true`).
   - It runs the script from the deployed checkout, which is the approved commit.
   - It backs up the config, restores the backup if `nginx -t` fails, then reloads.

**If the log says NO** (the deploy user has no passwordless sudo), this is the shortest safe admin procedure. It runs
once, as root, on the server, with the script from the deployed checkout pinned to the approved commit and copied to
a root-only temporary folder:
```
APP_DIR=<deploy path>                                   # the DEPLOY_PATH variable
git -c safe.directory='*' -C "$APP_DIR" rev-parse HEAD  # must equal the approved merge commit
D=$(mktemp -d) && chmod 700 "$D"
install -m 0600 "$APP_DIR/scripts/server/apply-nginx-v2.1.sh" "$D/apply.sh"
sha256sum "$D/apply.sh"                                 # must equal the SHA-256 in docs/v2.1/PROGRESS.md
less "$D/apply.sh"                                      # review
bash "$D/apply.sh"                                      # dry run: review the diff
bash "$D/apply.sh" --apply && rm -rf "$D"
```
**Server identity:** `82.165.222.182`, from this workstation's SSH config, is **not** the InnoviaBurst origin. With
SNI `innoviaburst.com` it serves a Plesk default certificate (`*.plesk.page`) and returns 404 for `/en/`. The real
origin is only known to the deploy job (`SSH_HOST` secret), which is why the pipeline is used. The temporary key
created on this workstation was never installed anywhere. Delete it with
`rm ~/.ssh/innoviaburst_vps_ed25519 ~/.ssh/innoviaburst_vps_ed25519.pub`.

## B. Deployment
- [ ] **CI:** green on the pull request's latest commit.
- [ ] **Preview reviewed:** run `node scripts/preview-server.mjs` in the worktree, open http://localhost:5055/en/, then stop the server.
- [ ] **A1 done.**
- [ ] **Merge:** merge the pull request into `production`. GitHub Actions runs the tests, then `deploy.sh`; the deploy is skipped if the tests fail.
- [ ] **Deploy run:** the Actions run for the merge commit shows `test: success`, `deploy: success`.
- [ ] **nginx (A3):** review the dry-run diff in the deploy log, then run the workflow manually with **apply_nginx** (or the admin procedure if the log says NO).
  - The script inserts missing blocks, corrects outdated ones, keeps correct ones, backs up, and restores the backup if `nginx -t` fails.
  - Check: `curl -sI https://innoviaburst.com/models/burst-1.web.glb` shows `model/gltf-binary`. After the deploy, `/models/burst-1` should show the same, and `/lead-ok` should return `204`.

## C. Post-deploy checks (about 10 minutes)
- [ ] These URLs return 200 and look right:
  - `/en/`
  - `/fr/`
  - `/en/capabilities#mobile`, which scrolls to Mobile apps
  - `/fr/contact?goal=consulting`, with "Obtenir un avis…" preselected
  - `/en/works/`
- [ ] **Home:** the first screen reads "Web · Mobile · Integration · AI". The "Where to start" band shows four pathways.
- [ ] **Services menu:** shows "By need" and "Fixed scope", on a V2 page (About) and a React page (AI Ops Sprint).
- [ ] **Reload test:** scroll to Product and reload. The product is built and the copy is visible.
- [ ] **Footer Pause motion:** works with the keyboard (Tab to it, Enter) and survives a reload.
- [ ] **Real phones:** one iPhone (Safari) and one Android (Chrome).
  - Hero.
  - Rotate to landscape.
  - Cookie banner in French.
  - Contact form up to the review step. Do not send unless doing A2.
- [ ] **A2:** the single real test send, with your approval.
- [ ] **Search Console:** submit `https://innoviaburst.com/sitemap.xml` again (free). Check Core Web Vitals after about 28 days.

## D. Rollback
Use it if a post-deploy check fails in a way that matters to visitors.

1. **Revert (preferred; keeps history, tested by CI before it deploys):**
   ```
   git fetch origin
   git checkout -B rollback origin/production
   git revert -m 1 <merge-commit-sha>        # the "Merge pull request #1" commit
   git push origin rollback:production
   ```
   The deploy workflow tests and redeploys the previous site, in about the same time as a normal deploy.
2. **The two nginx locations can stay.** They only log; the previous site never calls them.
3. **Fastest server-side rollback**, which needs shell access on the server: `IB_ROLLBACK_PREV=1 bash deploy.sh` swaps the previous build (`dist.prev`) back in without a rebuild. The next pushed deploy replaces it again.
4. **Emergency fallback:** if the V2 build itself is the problem and a revert is not possible, run the deploy with `IB_SKIP_V2=1`. This ships the React pages without the V2 layer, as documented in `deploy.sh`.
5. **Reference:** `legacy/production-before-v2.1` holds the exact previous production commit (`0495bb8`).

After a rollback, nothing else needs undoing. No data migration, URL change or third-party setting depends on V2.1.
