#!/usr/bin/env bash
set -euo pipefail

#############################################
# innoviaBURST deploy (safe swap version, 2026-12-08)
#############################################
# What changed compared with the previous script, and why:
#
#   BEFORE  the script ran `rm -rf node_modules dist package-lock.json` inside the live
#           folder and then built in place. nginx serves $APP_DIR/dist/client, so the
#           site was gone for the whole install + build, and stayed gone if the build failed.
#
#   NOW     1. Preflight: node >= 20.19, npm, git, tar and python3 are checked before
#              anything is touched. A missing tool stops the deploy with a clear message.
#           2. The source is copied to a staging folder ($APP_DIR/.deploy-stage) and the
#              install + build run THERE. The live dist/ is never written during a build.
#           3. The staged build must pass `npm run build` (which includes the V2
#              integration and its guards) AND scripts/check-dist.mjs.
#           4. Only then is the build swapped in: dist -> dist.prev, staged dist -> dist.
#              Two renames on the same filesystem, so the site is never half copied.
#           5. Any failure before the swap leaves the running site exactly as it was.
#           6. The previous build is kept as dist.prev. `IB_ROLLBACK_PREV=1 bash deploy.sh`
#              puts it back in seconds, with no build and no network.
#
# Unchanged: the branch that is deployed, the git fetch/reset, the .env handling, the
# IB_SKIP_V2 switch, the PM2 static server. No network call was added.
#
# Switches (environment variables):
#   IB_SKIP_V2=1        build without the V2 pages (the React pages come back at the same
#                       URLs). Passed straight through to scripts/integrate-v2.mjs.
#   IB_ROLLBACK_PREV=1  no build: swap dist and dist.prev back, then reload PM2.

#############################################
# CONFIG (all overridable from SSH env vars)
#############################################
APP_DIR="${APP_DIR:-/var/www/innoviaburst}"
BRANCH="${BRANCH:-production}"
REPO_URL="${REPO_URL:-}"
BUILD_DIR="${BUILD_DIR:-dist}"

ENV_FILE="$APP_DIR/.env"
ENV_PAYLOAD_PATH="${ENV_PAYLOAD_PATH:-/tmp/innoviaburst.env}"

PM2_APP="${PM2_APP:-innoviaburst}"
APP_PORT="${APP_PORT:-8000}"

# If you have nvm installed, pass NVM_DIR from workflow vars.NVM_DIR or default to $HOME/.nvm
NVM_DIR="${NVM_DIR:-$HOME/.nvm}"

# NEW: where the build happens, and where the previous build is kept.
# Both live inside $APP_DIR so they are on the same filesystem as the live dist/
# (a rename is only instant on one filesystem). Neither is tracked by git, and
# `git reset --hard` does not remove untracked folders.
STAGE_DIR="${STAGE_DIR:-$APP_DIR/.deploy-stage}"
LIVE_DIR="$APP_DIR/$BUILD_DIR"
PREV_DIR="$APP_DIR/$BUILD_DIR.prev"

#############################################
# Logger
#############################################
log() { printf '[%s] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*"; }
die() { log "ERROR: $*"; exit 1; }

#############################################
# NEW: failure message
#############################################
# SWAPPED flips to 1 at the moment the new build goes live. If the script stops
# before that (set -e, a failed check, Ctrl-C), say clearly that the running site
# was not touched, so nobody has to guess the state of production.
SWAPPED=0
on_exit() {
  local code=$?
  if [[ $code -ne 0 && $SWAPPED -eq 0 ]]; then
    log "Deploy stopped (exit $code) BEFORE the swap. The running site is untouched."
    [[ -d "$STAGE_DIR" ]] && log "The failed build is kept in $STAGE_DIR for inspection (removed on the next run)."
  elif [[ $code -ne 0 ]]; then
    log "Deploy stopped (exit $code) AFTER the swap. The new build is live. To go back: IB_ROLLBACK_PREV=1 bash deploy.sh"
  fi
}
trap on_exit EXIT

#############################################
# LOAD NODE (NVM)
#############################################
if [ -f "$NVM_DIR/nvm.sh" ]; then
  log "Loading NVM from $NVM_DIR"
  # shellcheck disable=SC1090
  source "$NVM_DIR/nvm.sh"
else
  log "NVM not found at $NVM_DIR, using system node"
fi

#############################################
# NEW: PREFLIGHT (nothing has been touched yet)
#############################################
# The old script only printed the versions and found out about a missing or old
# tool halfway through the build, after the site had been deleted.
command -v node >/dev/null 2>&1 || die "node is not installed (or NVM did not load). Install Node 20.19+ (or 22.12+) and run again."
command -v npm  >/dev/null 2>&1 || die "npm is not installed. It ships with Node: reinstall Node 20.19+."
command -v git  >/dev/null 2>&1 || die "git is not installed."
command -v tar  >/dev/null 2>&1 || die "tar is not installed (used to copy the source into the staging folder)."

# Node >= 20.19. labs/v2 builds with Vite 8, whose supported range is ^20.19 or >=22.12
# (so 21.x and 22.0-22.11 are refused too, same rule as scripts/integrate-v2.mjs).
NODE_VERSION="$(node -p 'process.versions.node')"
NODE_MAJOR="${NODE_VERSION%%.*}"
NODE_REST="${NODE_VERSION#*.}"
NODE_MINOR="${NODE_REST%%.*}"
if ! { { [[ "$NODE_MAJOR" -eq 20 ]] && [[ "$NODE_MINOR" -ge 19 ]]; } \
    || { [[ "$NODE_MAJOR" -eq 22 ]] && [[ "$NODE_MINOR" -ge 12 ]]; } \
    || [[ "$NODE_MAJOR" -gt 22 ]]; }; then
  die "Node $NODE_VERSION is too old for the build. Needed: 20.19 or newer on the 20 line, or 22.12+. Upgrade Node (nvm install 22) and run again."
fi

# python3 generates the French V2 pages (labs/v2/i18n/build_fr.py runs inside the V2 build).
# It is not needed for the IB_SKIP_V2=1 rollback build, so that path is not blocked by it.
if [[ "${IB_SKIP_V2:-0}" != "1" ]]; then
  command -v python3 >/dev/null 2>&1 || die "python3 is not installed. It generates the French V2 pages. Install it (apt install python3), or deploy with IB_SKIP_V2=1 to ship the React pages."
fi

# PM2 is only the secondary static server (nginx serves the files itself), so a
# missing pm2 is reported now but does not block the deploy.
HAVE_PM2=1
command -v pm2 >/dev/null 2>&1 || { HAVE_PM2=0; log "WARNING: pm2 not found. The build will go live for nginx, the PM2 step will be skipped."; }

log "Node: $NODE_VERSION"
log "NPM:  $(npm -v)"
[[ "${IB_SKIP_V2:-0}" == "1" ]] || log "Python: $(python3 --version 2>&1)"

#############################################
# NEW: ONE DEPLOY AT A TIME
#############################################
# Two deploys at once would fight over the staging folder. flock releases the lock
# by itself when the script ends, even if it is killed. Skipped where flock is missing.
mkdir -p "$APP_DIR"
if command -v flock >/dev/null 2>&1; then
  exec 9>"$APP_DIR/.deploy.lock"
  flock -n 9 || die "another deploy is already running (lock: $APP_DIR/.deploy.lock)."
fi

#############################################
# PM2 (same behaviour as before, moved into a function so the rollback can use it)
#############################################
reload_pm2() {
  local serve_dir="$1"
  if [[ $HAVE_PM2 -eq 0 ]]; then log "pm2 not installed, skipped"; return 0; fi
  cd "$APP_DIR"
  log "Reloading PM2"
  # `pm2 restart` replays the args the process was first created with, so it would
  # keep serving the old web root forever. Recreate it instead — nginx serves the
  # static files directly, so this process is not on the critical path.
  if pm2 describe "$PM2_APP" >/dev/null 2>&1; then
    log "Removing existing PM2 process so it picks up $serve_dir"
    pm2 delete "$PM2_APP"
  fi
  log "Starting PM2 static server on $serve_dir:$APP_PORT"
  pm2 serve "$serve_dir" "$APP_PORT" --name "$PM2_APP"
  pm2 save
}

# Vike pre-renders the servable site into "<build>/client" and its SSR bundle
# into "<build>/server"; a plain Vite SPA build writes straight into "<build>".
# Detect which one we got so the same script keeps working either way. Do NOT
# test for a root index.html: "/" is a locale negotiation handled by nginx, so
# the pre-render starts at en/index.html and fr/index.html.
serve_subdir() { if [[ -d "$1/client" ]]; then echo "/client"; else echo ""; fi; }

#############################################
# NEW: INSTANT ROLLBACK (no build, no git, no network)
#############################################
# Swaps dist and dist.prev. Running it a second time swaps them back.
if [[ "${IB_ROLLBACK_PREV:-0}" == "1" ]]; then
  [[ -d "$PREV_DIR" ]] || die "no previous build at $PREV_DIR, nothing to roll back to."
  log "Rolling back to the previous build ($PREV_DIR)"
  rm -rf "$LIVE_DIR.swap"
  if [[ -d "$LIVE_DIR" ]]; then mv "$LIVE_DIR" "$LIVE_DIR.swap"; fi
  mv "$PREV_DIR" "$LIVE_DIR"
  SWAPPED=1
  if [[ -d "$LIVE_DIR.swap" ]]; then mv "$LIVE_DIR.swap" "$PREV_DIR"; fi
  reload_pm2 "$BUILD_DIR$(serve_subdir "$LIVE_DIR")"
  log "Rollback done. The build that was live is now in $PREV_DIR."
  exit 0
fi

#############################################
# FIRST DEPLOY OR UPDATE (unchanged)
#############################################
log "Using app directory: $APP_DIR"
cd "$APP_DIR"

if [[ ! -d "$APP_DIR/.git" || ! -f "$APP_DIR/package.json" ]]; then
  if [[ -z "$REPO_URL" ]]; then
    die "REPO_URL is empty. Provide REPO_URL via workflow."
  fi

  TMP_CLONE="/tmp/innoviaburst_clone_$$"
  log "First deploy → cloning into: $TMP_CLONE"
  git clone --branch "$BRANCH" "$REPO_URL" "$TMP_CLONE"

  log "Copying project to $APP_DIR"
  rsync -a "$TMP_CLONE/" "$APP_DIR/"
  rm -rf "$TMP_CLONE"
else
  log "Updating existing repo"
  # This only updates the SOURCE files. dist/ is git-ignored, so the live site is not affected.
  git fetch --all
  git reset --hard "origin/$BRANCH"
fi

cd "$APP_DIR"

#############################################
# ENV SYNC (optional, unchanged)
#############################################
if [[ -f "$ENV_PAYLOAD_PATH" ]]; then
  log "Applying .env updates"
  mv "$ENV_PAYLOAD_PATH" "$ENV_FILE"
else
  log "No env file provided (skipped)"
fi

#############################################
# ENSURE .env EXISTS (unchanged)
#############################################
# .env is tracked, so `git reset --hard` above always restores it. This is
# only a guard for a first-ever clone that somehow lacks it.
touch "$ENV_FILE"

#############################################
# CHANGED: STAGE THE SOURCE
#############################################
# Old: `rm -rf node_modules dist package-lock.json` in the live folder.
# New: a clean copy of the source in $STAGE_DIR. tar keeps file dates (the sitemap
# uses them for <lastmod>). Left out of the copy: .git, every node_modules, the live
# and previous builds, old V2 build outputs, and the staging folder itself.
log "Staging source in $STAGE_DIR"
rm -rf "$STAGE_DIR"
mkdir -p "$STAGE_DIR"
tar -C "$APP_DIR" \
  --exclude="./.git" \
  --exclude="./node_modules" \
  --exclude="./labs/v2/node_modules" \
  --exclude="./$BUILD_DIR" \
  --exclude="./$BUILD_DIR.prev" \
  --exclude="./$BUILD_DIR.swap" \
  --exclude="./labs/v2/dist" \
  --exclude="./labs/v2/dist-integrated" \
  --exclude="./${STAGE_DIR#"$APP_DIR"/}" \
  --exclude="./.deploy.lock" \
  -cf - . | tar -C "$STAGE_DIR" -xf -

cd "$STAGE_DIR"

#############################################
# CHANGED: INSTALL + BUILD, IN THE STAGING FOLDER
#############################################
# Same install as before for the main app (fresh node_modules, lock file regenerated,
# --legacy-peer-deps), but in the staging copy: the staging folder starts with no
# node_modules, and the lock file is removed from the copy only.
log "Installing dependencies (staging)"
rm -f package-lock.json
npm install --legacy-peer-deps

# NEW: V2 dependencies, installed here so a registry problem shows up as its own step.
# `npm ci` installs exactly what labs/v2/package-lock.json pins. Without a lock file
# it falls back to `npm install`. Skipped for the IB_SKIP_V2=1 rollback build.
if [[ "${IB_SKIP_V2:-0}" != "1" && -f labs/v2/package.json ]]; then
  if [[ -f labs/v2/package-lock.json ]]; then
    log "Installing labs/v2 dependencies (npm ci)"
    (cd labs/v2 && npm ci --no-audit --no-fund)
  else
    log "Installing labs/v2 dependencies (npm install, no lock file found)"
    (cd labs/v2 && npm install --no-audit --no-fund)
  fi
else
  log "IB_SKIP_V2=1 (or no labs/v2): V2 dependencies not installed, React pages will ship"
fi

log "Building app (staging)"
# IB_SKIP_V2 is read from the environment by scripts/integrate-v2.mjs during postbuild.
npm run build

#############################################
# RESOLVE WEB ROOT (same detection as before, now on the staged build)
#############################################
STAGED_BUILD="$STAGE_DIR/$BUILD_DIR"
SUB="$(serve_subdir "$STAGED_BUILD")"
STAGED_WEB="$STAGED_BUILD$SUB"
SERVE_DIR="$BUILD_DIR$SUB"

if [[ -z "$(find "$STAGED_WEB" -name '*.html' -print -quit 2>/dev/null)" ]]; then
  die "no HTML documents under $STAGED_WEB — build produced nothing servable."
fi

#############################################
# NEW: CHECK THE STAGED BUILD
#############################################
# scripts/check-dist.mjs fails on leftover placeholder wording, pages without a
# <title>, internal links that lead nowhere, and a redirect list that differs
# between nginx.prod.conf and scripts/site-content.mjs. A build that fails here
# never goes live.
if [[ -f scripts/check-dist.mjs ]]; then
  log "Checking the staged build"
  node scripts/check-dist.mjs "$STAGED_WEB"
else
  log "WARNING: scripts/check-dist.mjs not found in this revision, dist checks skipped"
fi

#############################################
# NEW: SWAP
#############################################
# Everything above succeeded. Keep the live build as dist.prev, then move the new
# one in. Both steps are renames inside $APP_DIR, so they take no measurable time
# and a visitor never sees a partly copied site. If the second rename fails, the
# previous build is put back.
log "Swapping the new build in"
rm -rf "$PREV_DIR.old"
if [[ -d "$PREV_DIR" ]]; then mv "$PREV_DIR" "$PREV_DIR.old"; fi
if [[ -d "$LIVE_DIR" ]]; then mv "$LIVE_DIR" "$PREV_DIR"; fi
if ! mv "$STAGED_BUILD" "$LIVE_DIR"; then
  log "Swap failed, restoring the previous build"
  if [[ -d "$PREV_DIR" ]]; then mv "$PREV_DIR" "$LIVE_DIR"; fi
  if [[ -d "$PREV_DIR.old" ]]; then mv "$PREV_DIR.old" "$PREV_DIR"; fi
  die "could not move the new build into $LIVE_DIR. The previous build is still live."
fi
SWAPPED=1
rm -rf "$PREV_DIR.old"
log "Web root: $APP_DIR/$SERVE_DIR (previous build kept in $PREV_DIR)"

# The staging folder (mostly node_modules) is no longer needed.
cd "$APP_DIR"
rm -rf "$STAGE_DIR"

#############################################
# RUNNING PM2 (SERVE STATIC BUILD)
#############################################
reload_pm2 "$SERVE_DIR"

#############################################
# NGINX (V2.1): dry run on every deploy, apply only when asked
#############################################
# The site is already live at this point: nothing below can fail or undo the deploy.
# scripts/server/apply-nginx-v2.1.sh comes from this checkout (the deployed commit). It edits only the
# innoviaburst.com HTTPS server block, backs up first and restores the backup if `nginx -t` fails.
# Apply with the "apply_nginx" option of a manual run of the deploy workflow (IB_APPLY_NGINX=1).
NGX="$APP_DIR/scripts/server/apply-nginx-v2.1.sh"
if [[ -f "$NGX" ]]; then
  log "nginx (V2.1): dry run against the live config"
  bash "$NGX" || log "WARNING: nginx dry run did not complete (nginx untouched)."
  if [[ $EUID -eq 0 ]]; then NGX_CAN=root; elif sudo -n true 2>/dev/null; then NGX_CAN=sudo; else NGX_CAN=no; fi
  log "nginx (V2.1): this deploy can apply it without a password: $([[ $NGX_CAN == no ]] && echo NO || echo yes)"
  if [[ "${IB_APPLY_NGINX:-0}" == "1" ]]; then
    case "$NGX_CAN" in
      root) bash "$NGX" --apply || log "WARNING: nginx apply failed (the script restores its backup when nginx -t fails)." ;;
      sudo) sudo -n bash "$NGX" --apply || log "WARNING: nginx apply failed (the script restores its backup when nginx -t fails)." ;;
      *) log "nginx (V2.1): NOT applied. An administrator must run once: sudo bash $NGX --apply" ;;
    esac
  fi
fi

#############################################
# INDEXNOW (V2.1.1): announce only the pages that changed in this deploy
#############################################
# Compares the new build with dist.prev (sitemap URLs whose HTML differs, new or removed URLs) and POSTs that list to
# api.indexnow.org with the public key file. First deploy or no change: nothing is sent. It can never fail the deploy.
# Disable with IB_INDEXNOW=0.
if [[ "${IB_INDEXNOW:-1}" == "1" && -f "$APP_DIR/scripts/indexnow.mjs" && -n "${SWAPPED:-}" ]]; then
  log "IndexNow: pages changed by this deploy"
  timeout 60 node "$APP_DIR/scripts/indexnow.mjs" --prev "$PREV_DIR$SUB" --live "$LIVE_DIR$SUB" || log "WARNING: IndexNow step did not complete (the deploy is unaffected)."
fi

log "Deployment completed successfully 🎉"
