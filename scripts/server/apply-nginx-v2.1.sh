#!/usr/bin/env bash
# InnoviaBurst nginx changes (V2.1 + V2.1.1 technical SEO). Runs as root (the deploy pipeline uses sudo -n).
#
#   apply-nginx-v2.1.sh            # dry run: prints the diff, changes nothing
#   apply-nginx-v2.1.sh --apply    # backup, rewrite, nginx -t (restore on failure), reload, origin smoke test
#                                  # (restore + reload if ANY smoke check fails)
#
# Edits ONLY the server block that listens on 443 with "innoviaburst.com" as a whole server_name entry
# (n8n.innoviaburst.com and every other site are never touched); refuses when there is none or more than one.
# In that block it makes these exactly as below (insert when missing, replace when different, keep when equal):
#   location ^~ /models/      models as model/gltf-binary, cached a week (IDM download window, V2.1)
#   location = /lead-ok       privacy-first conversion log            (V2.1)
#   location = /lead-fail     lead delivery failure log               (V2.1)
#   location = /hit           audience beacons, IP-free log format ib_metrics (V2.1.1; lead logs use it too)
#   SEO region (V2.1.1)       real localized 404s, /en and /fr keep their slash, ONE URL form (no trailing
#                             slash: /en/x/ -> /en/x), 21 legacy URLs -> their successor in one 301
#   location /                no index.html fallback (was: every unknown URL answered 200 with the home stub)
# Safe to run again.
set -euo pipefail
APPLY=0; [[ "${1:-}" == "--apply" ]] && APPLY=1
command -v python3 >/dev/null || { echo "python3 is required (deploy.sh already requires it)."; exit 1; }

# the file holding THE innoviaburst.com HTTPS server block (exactly one, across every enabled config)
CANDIDATES=$(grep -lE "server_name[^;]*innoviaburst\.com" /etc/nginx/sites-enabled/* /etc/nginx/conf.d/*.conf 2>/dev/null | xargs -r -n1 readlink -f | sort -u || true)
[[ -n "$CANDIDATES" ]] || { echo "No nginx config with server_name innoviaburst.com found. Nothing changed."; exit 1; }
CONF=""
for f in $CANDIDATES; do
  if python3 - "$f" <<'PY'
import re, sys
t = open(sys.argv[1], encoding="utf-8").read()
def end(s, i):
    d = 0
    for j in range(i, len(s)):
        if s[j] == "{": d += 1
        elif s[j] == "}":
            d -= 1
            if d == 0: return j + 1
    return len(s)
hits = 0
for m in re.finditer(r"(?m)^\s*server\s*\{", t):
    b = t[m.end() - 1:end(t, m.end() - 1)]
    if re.search(r"listen\s+[^;]*443", b) and any("innoviaburst.com" in x.split() for x in re.findall(r"server_name\s+([^;]*);", b)): hits += 1
sys.exit(0 if hits else 1)
PY
  then [[ -z "$CONF" ]] || { echo "innoviaburst.com HTTPS server blocks in more than one file ($CONF, $f). Nothing changed."; exit 1; }; CONF="$f"; fi
done
[[ -n "$CONF" ]] || { echo "No HTTPS (listen 443) server block for innoviaburst.com found. Nothing changed."; exit 1; }
echo "Site config: $CONF"
NEW=$(mktemp); trap 'rm -f "$NEW"' EXIT

python3 - "$CONF" "$NEW" <<'PY'
import re, sys
src, dst = sys.argv[1], sys.argv[2]
text = open(src, encoding="utf-8", newline="").read()  # keep the file's own line endings

BLOCKS = [
    ("location ^~ /models/", """    # V2.1: every model served as model/gltf-binary (extensionless /models/burst-1); a generic
    # application/octet-stream made download managers (IDM) open a download window on the home page.
    location ^~ /models/ {
        expires 7d;
        add_header Cache-Control "public, max-age=604800";
        add_header X-Content-Type-Options "nosniff" always;
        types { }
        default_type model/gltf-binary;
        try_files $uri =404;
    }
"""),
    ("location = /lead-ok", """    # V2.1: confirmed leads (form, intent, page, referring host; no personal data)
    location = /lead-ok {
        access_log /var/log/nginx/innoviaburst-leads.log ib_metrics;
        limit_except GET POST { deny all; }
        add_header Cache-Control "no-store" always;
        return 204;
    }
"""),
    ("location = /lead-fail", """    # V2.1: lead delivery failures (reason, status, form, page; no personal data)
    location = /lead-fail {
        access_log /var/log/nginx/innoviaburst-lead-fail.log ib_metrics;
        limit_except GET POST { deny all; }
        add_header Cache-Control "no-store" always;
        return 204;
    }
"""),
    ("location = /hit", """    # V2.1.1: privacy-first audience beacons (event, page, language, device class, source; no IP, no user agent)
    location = /hit {
        access_log /var/log/nginx/innoviaburst-hits.log ib_metrics;
        limit_except GET POST { deny all; }
        add_header Cache-Control "no-store" always;
        return 204;
    }
"""),
    # V2.1.1: replaces the live SPA-style catch-all. Same Cache-Control header as before, nothing else changes.
    ("location /", """    # V2.1.1: serve the exact pre-rendered page; unknown URLs get a REAL 404 (error_page in the SEO region)
    location / {
        add_header Cache-Control "no-cache" always;
        try_files $uri $uri/index.html =404;
    }
"""),
]

LEGACY = {  # must equal legacyRedirects() in scripts/site-content.mjs (checked in CI)
    "/about": "/en/about", "/capabilities": "/en/capabilities", "/lab": "/en/lab", "/contact": "/en/contact",
    "/work/sabboura": "/en/work/sabboura", "/automations": "/en/automations", "/resources": "/en/resources",
    "/industries": "/en/industries", "/trust": "/en/trust", "/subprocessors": "/en/subprocessors",
    "/privacy": "/en/privacy", "/cookies": "/en/cookies", "/terms": "/en/terms", "/works": "/en/works",
    "/ai-ops-sprint": "/en/ai-ops-sprint", "/automation-build": "/en/automation-build", "/mvp-launch": "/en/mvp-launch",
    "/work": "/en/works", "/work/professional-services-client-onboarding": "/en/works",
    "/work/saas-support-ticket-triage": "/en/works", "/coming-soon": "/en/",
}
# the old Work index directories (no page of their own; they answered 403): successor /{en,fr}/works
EXTRA = {"/en/work": "/en/works", "/fr/work": "/fr/works"}
legacy = "".join(f"    location = {k} {{ return 301 {v}; }}\n" for k, v in {**LEGACY, **EXTRA}.items())
slash = "".join(f"    location = {k}/ {{ return 301 {v}; }}\n" for k, v in {**LEGACY, **EXTRA}.items())
REGION = f"""# BEGIN innoviaburst v2.1.1 seo
    # Real localized 404 pages: the body is the en or fr 404 page, the status a true 404.
    set $ib_404 /en/404/index.html;
    if ($uri ~ ^/fr(/|$)) {{ set $ib_404 /fr/404/index.html; }}
    error_page 404 $ib_404;
    location = /en/404/index.html {{ internal; add_header Cache-Control "no-cache" always; add_header X-Robots-Tag "noindex" always; }}
    location = /fr/404/index.html {{ internal; add_header Cache-Control "no-cache" always; add_header X-Robots-Tag "noindex" always; }}
    # The locale homes keep their slash; every other page has none (canonicals, sitemap and links use that form).
    location = /en {{ return 301 /en/$is_args$args; }}
    location = /fr {{ return 301 /fr/$is_args$args; }}
    location ~ ^/(en|fr)/(.+)/$ {{ return 301 /$1/$2$is_args$args; }}
    # Legacy flat URLs (before the /en /fr split): one hop to their successor, with or without a final slash.
{legacy}{slash}# END innoviaburst v2.1.1 seo
"""

def block_end(s, open_brace):
    depth, i, q = 0, open_brace, None
    while i < len(s):
        c = s[i]
        if q:
            if c == q and s[i - 1] != "\\": q = None
        elif c in "\"'": q = c
        elif c == "#": i = s.find("\n", i); i = len(s) if i < 0 else i; continue
        elif c == "{": depth += 1
        elif c == "}":
            depth -= 1
            if depth == 0: return i + 1
        i += 1
    raise SystemExit("unbalanced braces in the config: nothing changed")

def find_https():
    found = []
    for m in re.finditer(r"(?m)^\s*server\s*\{", text):
        b = m.end() - 1; e = block_end(text, b); body = text[b:e]
        if re.search(r"listen\s+[^;]*443", body) and any("innoviaburst.com" in x.split() for x in re.findall(r"server_name\s+([^;]*);", body)):
            found.append((b, e))
    if len(found) != 1: raise SystemExit(f"{len(found)} innoviaburst.com HTTPS server blocks in {src}: nothing changed")
    return found[0]

def root_location(b, e):
    """start of the 'location / {' line (exactly '/', not '/models/') inside the block, above its comments"""
    m = re.search(r"(?m)^[ \t]*location\s+/\s*\{", text[b:e])
    if not m: return None
    at = b + m.start()
    while True:
        prev = text.rfind("\n", 0, at - 1)
        if prev >= 0 and text[prev + 1:at].strip().startswith("#") and "END innoviaburst" not in text[prev + 1:at]: at = prev + 1
        else: return at

norm = lambda t: [l.strip() for l in t.splitlines() if l.strip() and not l.strip().startswith("#")]

# 0) file level (http context): the IP-free log format used by the measurement logs
LOGFMT = """# BEGIN innoviaburst v2.1.1 log_format
# Measurement logs: time and request only (no IP address, no user agent, no referrer). Rotated with nginx's logs.
log_format ib_metrics escape=json '{"t":"$time_iso8601","m":"$request_method","u":"$request_uri"}';
# END innoviaburst v2.1.1 log_format
"""
l0, l1 = text.find("# BEGIN innoviaburst v2.1.1 log_format"), text.find("# END innoviaburst v2.1.1 log_format")
if l0 >= 0 and l1 > l0:
    l1 = text.index("\n", l1) + 1
    if norm(text[l0:l1]) == norm(LOGFMT): print("keep     log_format ib_metrics (already correct)")
    else: text = text[:l0] + LOGFMT + text[l1:]; print("replace  log_format ib_metrics (outdated)")
else:
    first = re.search(r"(?m)^[ \t]*server\s*\{", text)
    if not first: raise SystemExit("no server block: nothing changed")
    text = text[:first.start()] + LOGFMT + "\n" + text[first.start():]; print("insert   log_format ib_metrics")

# 1) the SEO region: replaced whole when present, else inserted above "location /"
b, e = find_https()
r0, r1 = text.find("# BEGIN innoviaburst v2.1.1 seo", b, e), text.find("# END innoviaburst v2.1.1 seo", b, e)
if r0 >= 0 and r1 > r0:
    r1 = text.index("\n", r1) + 1
    if norm(text[r0:r1]) == norm(REGION): print("keep     SEO region (already correct)")
    else: text = text[:r0] + REGION + text[r1:]; print("replace  SEO region (outdated)")
else:
    at = root_location(b, e)
    if at is None: raise SystemExit("no 'location / {' in the innoviaburst.com HTTPS block: nothing changed")
    text = text[:at] + REGION + "\n" + text[at:]; print("insert   SEO region")

# 2) the named location blocks
for spec, body in BLOCKS:
    b, e = find_https()
    inner = text[b:e]
    pat = r"(?m)^[ \t]*" + re.escape(spec).replace(r"\ ", r"\s+") + r"\s*\{"
    m = re.search(pat, inner)
    if m:
        start = b + m.start(); end = block_end(text, b + m.end() - 1)
        pre = text.rfind("\n", 0, start)
        while True:  # take directly preceding V2.1 comments along, so reruns do not stack them
            prev = text.rfind("\n", 0, pre); line = text[prev + 1:pre].strip()
            if line.startswith("# V2.1") or (line.startswith("#") and "IDM" in line): pre = prev
            else: break
        old = text[pre + 1:end]
        if norm(old) == norm(body): print(f"keep     {spec} (already correct)"); continue
        text = text[:pre + 1] + body.rstrip("\n") + text[end:]
        print(f"replace  {spec} (outdated)")
    else:
        at = root_location(b, e)
        if at is None: raise SystemExit(f"cannot place {spec}: nothing changed")
        # named blocks go above the SEO region (which sits directly above 'location /')
        rs = text.find("# BEGIN innoviaburst v2.1.1 seo", b, e)
        at = rs if 0 <= rs < at else at
        text = text[:at] + body + "\n" + text[at:]
        print(f"insert   {spec}")

open(dst, "w", encoding="utf-8", newline="").write(text)
PY

if cmp -s "$CONF" "$NEW"; then echo "Nothing to change."; exit 0; fi
if [[ $APPLY -eq 0 ]]; then echo; echo "Dry run. Diff of what --apply would write:"; diff -u "$CONF" "$NEW" || true; exit 0; fi

BACKUP="$CONF.bak-v2.1.1-$(date +%Y%m%d-%H%M%S)"
cp -p "$CONF" "$BACKUP"; echo "Backup: $BACKUP"
cat "$NEW" > "$CONF"
restore() { cp -p "$BACKUP" "$CONF"; nginx -t && systemctl reload nginx; echo "RESTORED the previous config and reloaded."; }
if ! nginx -t; then cp -p "$BACKUP" "$CONF"; echo "nginx -t FAILED: the backup was restored, nothing was reloaded."; exit 1; fi
systemctl reload nginx; echo "nginx reloaded."
sleep 3  # new workers start asynchronously after a reload

# Origin smoke test (bypasses Cloudflare). Any failure restores the backup.
O=(-sk -o /dev/null -m 10 --resolve innoviaburst.com:443:127.0.0.1)
fail=0
chk() { local got; got=$(curl "${O[@]}" -w "%{http_code} %{redirect_url}" "https://innoviaburst.com$1" | sed 's#https://innoviaburst.com##'); got=${got% }
  if [[ "$got" == "$2" ]]; then echo "  ok   $1 -> $got"; else echo "  FAIL $1 -> '$got' (expected '$2')"; fail=1; fi; }
echo "Origin smoke test:"
for u in $(curl -sk -m 10 --resolve innoviaburst.com:443:127.0.0.1 https://innoviaburst.com/sitemap.xml | grep -o '<loc>[^<]*</loc>' | sed 's#<loc>https://innoviaburst.com##;s#</loc>##'); do chk "$u" "200"; done
chk /en/capabilities/ "301 /en/capabilities"
chk /en "301 /en/"
chk /fr "301 /fr/"
chk /about "301 /en/about"
chk /about/ "301 /en/about"
chk /work "301 /en/works"
chk /coming-soon "301 /en/"
chk /en/work/ "301 /en/works"
chk /en/work "301 /en/works"
chk /fr/work "301 /fr/works"
chk /en/does-not-exist "404"
chk /fr/nope "404"
chk /wp-login.php "404"
chk /models/burst-1 "200"
chk /lead-ok "204"
chk "/hit?e=pageview&p=/en/" "204"
chk /robots.txt "200"
chk /sitemap.xml "200"
chk /favicon.ico "200"
chk / "200"
if curl -sk -m 10 --resolve innoviaburst.com:443:127.0.0.1 "https://innoviaburst.com/fr/nope" 2>/dev/null | grep -q 'lang="fr"'; then echo "  ok   /fr/nope has the French 404 body"; else echo "  FAIL /fr/nope body is not French"; fail=1; fi
if [[ $fail -ne 0 ]]; then echo "Smoke test FAILED."; restore; exit 1; fi
echo "Smoke test passed."
echo "Undo: cp -p '$BACKUP' '$CONF' && nginx -t && systemctl reload nginx"
