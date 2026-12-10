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

## A3. Temporary, narrowly scoped server access (for the nginx change)
**Who:** the existing deploy user (the `SSH_USERNAME` GitHub secret), never root.
**What sudo allows:** exactly one root-owned script, `/usr/local/sbin/apply-nginx-v2.1`, and reading the two lead logs. Nothing else.
**Key:** a dedicated release key, `innoviaburst-v2.1-release`, revoked after the release.

1. **Confirm the server identity first.** On the VPS, run `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`. Tell Claude the host (`SSH_HOST`) and the fingerprint, so the connection can be checked against it.
   - Note: `82.165.222.182`, in this workstation's SSH config, is **not** the InnoviaBurst origin. It returns 404 for `/en/`.
2. **As root on the VPS, once:**
   ```
   DEPLOY_USER=<deploy user>          # the SSH_USERNAME the GitHub deploy uses
   APP_DIR=<deploy path>              # the DEPLOY_PATH variable, e.g. /var/www/innoviaburst
   # the script, straight from the repository (read it before installing: it is short)
   git -c safe.directory='*' -C "$APP_DIR" fetch -q origin v2.1/phase1-stabilization
   git -c safe.directory='*' -C "$APP_DIR" show FETCH_HEAD:scripts/server/apply-nginx-v2.1.sh > /tmp/apply-nginx-v2.1.sh
   less /tmp/apply-nginx-v2.1.sh
   install -o root -g root -m 0755 /tmp/apply-nginx-v2.1.sh /usr/local/sbin/apply-nginx-v2.1
   cat > /etc/sudoers.d/innoviaburst-v21 <<EOF
   $DEPLOY_USER ALL=(root) NOPASSWD: /usr/local/sbin/apply-nginx-v2.1, /usr/local/sbin/apply-nginx-v2.1 --apply, /usr/bin/tail -n 20 /var/log/nginx/innoviaburst-leads.log, /usr/bin/tail -n 20 /var/log/nginx/innoviaburst-lead-fail.log
   EOF
   chmod 0440 /etc/sudoers.d/innoviaburst-v21 && visudo -cf /etc/sudoers.d/innoviaburst-v21
   echo 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAICUzaUKhtOpUAuq+HwFTS7EOw+KKFofVceZI12C1jG6C innoviaburst-v2.1-release (Claude Code, 2026-12-10)' >> "$(getent passwd "$DEPLOY_USER" | cut -d: -f6)/.ssh/authorized_keys"
   ```
3. **Revoke after the release** (Claude does steps i and ii if it still has access, then confirms; you can also run all three yourself):
   1. `sudo rm -f /etc/sudoers.d/innoviaburst-v21 /usr/local/sbin/apply-nginx-v2.1`. Removing the sudoers file needs root, so this step is yours.
   2. `sed -i '/innoviaburst-v2.1-release/d' ~/.ssh/authorized_keys`, as the deploy user.
   3. On the workstation, delete `~/.ssh/innoviaburst_vps_ed25519` and its `.pub`.

## B. Deployment
- [ ] **CI:** green on the pull request's latest commit.
- [ ] **Preview reviewed:** run `node scripts/preview-server.mjs` in the worktree, open http://localhost:5055/en/, then stop the server.
- [ ] **A1 done.**
- [ ] **Merge:** merge the pull request into `production`. GitHub Actions runs the tests, then `deploy.sh`; the deploy is skipped if the tests fail.
- [ ] **Deploy run:** the Actions run for the merge commit shows `test: success`, `deploy: success`.
- [ ] **nginx on the VPS** (deploy.sh does not install nginx config): `sudo /usr/local/sbin/apply-nginx-v2.1` (dry run; review the diff), then `--apply`.
  - The script inserts missing blocks, corrects outdated ones, keeps correct ones, backs up, and restores the backup if `nginx -t` fails.
  - It can run **before** the merge.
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
3. **Emergency fallback:** if the V2 build itself is the problem and a revert is not possible, run the deploy with `IB_SKIP_V2=1`. This ships the React pages without the V2 layer, as documented in `deploy.sh`.
4. **Reference:** `legacy/production-before-v2.1` holds the exact previous production commit (`0495bb8`).

After a rollback, nothing else needs undoing. No data migration, URL change or third-party setting depends on V2.1.
