#!/usr/bin/env bash
# V2.1 nginx changes for the InnoviaBurst VPS. Run as root (directly, or via the narrowly scoped sudo rule in
# docs/v2.1/RELEASE_CHECKLIST.md). Install it root-owned and not writable by the deploy user.
#
#   apply-nginx-v2.1            # dry run: prints the diff, changes nothing
#   apply-nginx-v2.1 --apply    # backup, rewrite, nginx -t (restores the backup on failure), reload, header check
#
# In the HTTPS server block of the innoviaburst.com site, these three blocks are made exactly as below: a block
# that is missing is inserted, a block that exists but differs (outdated) is replaced, an identical one is kept.
#   location ^~ /models/   every model served as model/gltf-binary, cached a week. Fixes the IDM download window
#                          (models were application/octet-stream, no-cache) and the per-visit model re-download.
#   location = /lead-ok    privacy-first conversion log  (/var/log/nginx/innoviaburst-leads.log)
#   location = /lead-fail  lead delivery failure log     (/var/log/nginx/innoviaburst-lead-fail.log)
# Nothing else in the config is touched. Safe to run again.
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
    if re.search(r"listen\s+[^;]*443", b) and any("innoviaburst.com" in m.split() for m in re.findall(r"server_name\s+([^;]*);", b)): hits += 1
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
        access_log /var/log/nginx/innoviaburst-leads.log;
        limit_except GET POST { deny all; }
        add_header Cache-Control "no-store" always;
        return 204;
    }
"""),
    ("location = /lead-fail", """    # V2.1: lead delivery failures (reason, status, form, page; no personal data)
    location = /lead-fail {
        access_log /var/log/nginx/innoviaburst-lead-fail.log;
        limit_except GET POST { deny all; }
        add_header Cache-Control "no-store" always;
        return 204;
    }
"""),
]

def block_end(s, open_brace):
    """index just after the brace that closes the one at open_brace (ignores braces in comments and quotes)"""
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

# THE innoviaburst.com HTTPS server block: "listen ...443" and "innoviaburst.com" as a whole server_name entry
# (subdomains such as n8n.innoviaburst.com do not count), exactly one
def find_https():
    found = []
    for m in re.finditer(r"(?m)^\s*server\s*\{", text):
        b = m.end() - 1; e = block_end(text, b); body = text[b:e]
        if re.search(r"listen\s+[^;]*443", body) and any("innoviaburst.com" in m.split() for m in re.findall(r"server_name\s+([^;]*);", body)): found.append((b, e))
    if len(found) != 1: raise SystemExit(f"{len(found)} innoviaburst.com HTTPS server blocks in {src}: nothing changed")
    return found[0]
https = find_https()

for spec, body in BLOCKS:
    b, e = https
    inner = text[b:e]
    m = re.search(r"(?m)^[ \t]*" + re.escape(spec).replace(r"\ ", r"\s+") + r"\s*\{", inner)
    if m:
        start = b + m.start()
        end = block_end(text, b + m.end() - 1)
        # take a directly preceding V2.1 comment along, so a rerun does not stack comments
        pre = text.rfind("\n", 0, start)
        while True:
            prev = text.rfind("\n", 0, pre)
            line = text[prev + 1:pre]
            if line.strip().startswith("# V2.1") or (line.strip().startswith("#") and "IDM" in line): pre = prev
            else: break
        old = text[pre + 1:end].rstrip("\n") + "\n"
        norm = lambda t: [l.strip() for l in t.splitlines() if l.strip() and not l.strip().startswith("#")]  # directives only
        if norm(old) == norm(body): print(f"keep     {spec} (already correct)"); continue
        text = text[:pre + 1] + body.rstrip("\n") + text[end:]
        print(f"replace  {spec} (outdated)")
    else:
        root = re.search(r"(?m)^[ \t]*location\s+/\s*\{", inner)
        at = b + (root.start() if root else len(inner) - 1)
        # go above the comment lines that belong to "location / {"
        while True:
            prev = text.rfind("\n", 0, at - 1)
            if prev >= 0 and text[prev + 1:at].strip().startswith("#"): at = prev + 1
            else: break
        text = text[:at] + body + "\n" + text[at:]
        print(f"insert   {spec}")
    https = find_https()  # the block moved: find it again

open(dst, "w", encoding="utf-8", newline="").write(text)
PY

if cmp -s "$CONF" "$NEW"; then echo "Nothing to change."; exit 0; fi
if [[ $APPLY -eq 0 ]]; then echo; echo "Dry run. Diff of what --apply would write:"; diff -u "$CONF" "$NEW" || true; exit 0; fi

BACKUP="$CONF.bak-v2.1-$(date +%Y%m%d-%H%M%S)"
cp -p "$CONF" "$BACKUP"; echo "Backup: $BACKUP"
cat "$NEW" > "$CONF"
if nginx -t; then
  systemctl reload nginx; echo "nginx reloaded."
else
  cp -p "$BACKUP" "$CONF"; echo "nginx -t FAILED: the backup was restored, nothing was reloaded."; exit 1
fi
echo; echo "Origin checks (bypassing Cloudflare):"
for p in /models/burst-1 /models/burst-1.web.glb /lead-ok; do
  curl -skI --resolve innoviaburst.com:443:127.0.0.1 "https://innoviaburst.com$p" | grep -iE "^HTTP|content-type|cache-control" | sed "s#^#  $p  #"
done
echo "Undo: cp -p '$BACKUP' '$CONF' && nginx -t && systemctl reload nginx"
