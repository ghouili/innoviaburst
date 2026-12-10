#!/usr/bin/env bash
# V2.1 nginx changes for the InnoviaBurst VPS. Run once, as root (or with sudo), on the server:
#
#   sudo bash apply-nginx-v2.1.sh            # dry run: shows what would change, changes nothing
#   sudo bash apply-nginx-v2.1.sh --apply    # backs up, inserts, tests, reloads (restores the backup if nginx -t fails)
#
# Adds to the HTTPS server block of the site, only if missing:
#   location ^~ /models/   every model served as model/gltf-binary, cached a week. Fixes the IDM download window
#                          (the model was application/octet-stream, no-cache) and the model re-downloading per visit.
#   location = /lead-ok    privacy-first conversion log  (/var/log/nginx/innoviaburst-leads.log)
#   location = /lead-fail  lead delivery failure log     (/var/log/nginx/innoviaburst-lead-fail.log)
# Nothing else in the live config is touched. Safe to run again: blocks that exist are skipped.
set -euo pipefail
APPLY=0; [[ "${1:-}" == "--apply" ]] && APPLY=1

CONF=$(grep -lE "server_name[^;]*innoviaburst\.com" /etc/nginx/sites-enabled/* /etc/nginx/conf.d/*.conf 2>/dev/null | head -1 || true)
[[ -n "$CONF" ]] || { echo "No nginx config with server_name innoviaburst.com found."; exit 1; }
CONF=$(readlink -f "$CONF")
echo "Site config: $CONF"

SNIPPET=$(mktemp)
has() { grep -qE "$1" "$CONF"; }
if has 'location \^~ /models/'; then
  echo "skip  /models/ (already present: check it says default_type model/gltf-binary)"
  grep -nA8 'location \^~ /models/' "$CONF" | sed 's/^/      /'
else
  cat >> "$SNIPPET" <<'NGINX'
    # V2.1: every model served as model/gltf-binary (extensionless /models/burst-1); a generic
    # application/octet-stream made download managers (IDM) open a download window on the home page.
    location ^~ /models/ {
        expires 7d;
        add_header Cache-Control "public, max-age=604800";
        add_header X-Content-Type-Options "nosniff" always;
        types { }
        default_type model/gltf-binary;
        try_files $uri =404;
    }

NGINX
  echo "add   /models/"
fi
if has 'location = /lead-ok'; then echo "skip  /lead-ok (already present)"; else
  cat >> "$SNIPPET" <<'NGINX'
    # V2.1: confirmed leads (form, intent, page, referring host; no personal data)
    location = /lead-ok {
        access_log /var/log/nginx/innoviaburst-leads.log;
        limit_except GET POST { deny all; }
        add_header Cache-Control "no-store" always;
        return 204;
    }

NGINX
  echo "add   /lead-ok"
fi
if has 'location = /lead-fail'; then echo "skip  /lead-fail (already present)"; else
  cat >> "$SNIPPET" <<'NGINX'
    # V2.1: lead delivery failures (reason, status, form, page; no personal data)
    location = /lead-fail {
        access_log /var/log/nginx/innoviaburst-lead-fail.log;
        limit_except GET POST { deny all; }
        add_header Cache-Control "no-store" always;
        return 204;
    }

NGINX
  echo "add   /lead-fail"
fi

if [[ ! -s "$SNIPPET" ]]; then echo "Nothing to add."; rm -f "$SNIPPET"; exit 0; fi

# Insert before the first "location / {" that follows "listen 443" (the HTTPS server block).
NEW=$(mktemp)
awk -v snip="$SNIPPET" '
  /listen[[:space:]]+443/ { in443 = 1 }
  in443 && !done && /^[[:space:]]*location[[:space:]]+\/[[:space:]]*\{/ { while ((getline l < snip) > 0) print l; done = 1 }
  { print }
  END { if (!done) exit 3 }
' "$CONF" > "$NEW" || { echo "Could not find 'location / {' in the HTTPS server block. Nothing changed."; exit 1; }

if [[ $APPLY -eq 0 ]]; then
  echo; echo "Dry run. Diff of what --apply would write:"; diff -u "$CONF" "$NEW" || true
  rm -f "$SNIPPET" "$NEW"; exit 0
fi

BACKUP="$CONF.bak-v2.1-$(date +%Y%m%d-%H%M%S)"
cp -p "$CONF" "$BACKUP"; echo "Backup: $BACKUP"
cat "$NEW" > "$CONF"; rm -f "$SNIPPET" "$NEW"
if nginx -t; then
  systemctl reload nginx
  echo "nginx reloaded."
else
  cp -p "$BACKUP" "$CONF"; echo "nginx -t FAILED: the backup was restored, nothing was reloaded."; exit 1
fi

echo; echo "Checks (through the origin, bypassing Cloudflare):"
for p in /models/burst-1 /lead-ok; do
  curl -skI --resolve innoviaburst.com:443:127.0.0.1 "https://innoviaburst.com$p" | grep -iE "^HTTP|content-type|cache-control" | sed "s#^#  $p  #"
done
echo "Expected: /models/burst-1 200 model/gltf-binary public, max-age=604800 (after V2.1 is deployed) · /lead-ok 204"
echo "Undo: cp -p '$BACKUP' '$CONF' && nginx -t && systemctl reload nginx"
