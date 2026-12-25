#!/usr/bin/env bash
# Repeatable, non-destructive release deployment script for Portfolio V2
# Usage: sudo -u portfolio /var/www/portfolio/repo/deploy/deploy.sh
# Requires: git, node, npm, flock, curl, sudo rights only for systemctl restart portfolio-backend.

set -euo pipefail

APP_ROOT="${APP_ROOT:-/var/www/portfolio}"
REPO_DIR="${REPO_DIR:-$APP_ROOT/repo}"
RELEASES_DIR="${RELEASES_DIR:-$APP_ROOT/releases}"
CURRENT_LINK="${CURRENT_LINK:-$APP_ROOT/current}"
ENV_FILE="${ENV_FILE:-/etc/portfolio/backend.env}"
BRANCH="${BRANCH:-Portfolio-v2-design}"
LOCK_FILE="${LOCK_FILE:-/tmp/portfolio-deploy.lock}"
KEEP_RELEASES="${KEEP_RELEASES:-5}"
SERVICE_NAME="${SERVICE_NAME:-portfolio-backend}"
BACKUP_SCRIPT="${BACKUP_SCRIPT:-$REPO_DIR/deploy/backup.sh}"
HEALTH_URL="${HEALTH_URL:-http://127.0.0.1:5000/api/health}"
READY_URL="${READY_URL:-http://127.0.0.1:5000/api/ready}"
PUBLIC_CHECK_URL="${PUBLIC_CHECK_URL:-}"

log() { printf '[deploy %s] %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"; }

# Read a single KEY=VALUE entry safely without executing the env file as shell code
read_env_var() {
  local key="$1" file="$2" line value
  line="$(grep -E "^${key}=" "$file" | tail -n 1 || true)"
  [[ -z "$line" ]] && return 0
  value="${line#*=}"
  value="${value%$'\r'}"
  if [[ "$value" =~ ^\"(.*)\"$ ]]; then
    value="${BASH_REMATCH[1]}"
  elif [[ "$value" =~ ^\'(.*)\'$ ]]; then
    value="${BASH_REMATCH[1]}"
  fi
  printf '%s' "$value"
}

# 1. Verify configuration
[[ -r "$ENV_FILE" ]] || { log "ERROR: Cannot read $ENV_FILE (expected root:portfolio mode 0640)"; exit 1; }
[[ -d "$REPO_DIR/.git" ]] || { log "ERROR: Missing git repo at $REPO_DIR"; exit 1; }

PGDATABASE="$(read_env_var PGDATABASE "$ENV_FILE")"
[[ -n "$PGDATABASE" ]] || { log "ERROR: PGDATABASE is not set in $ENV_FILE"; exit 1; }
if [[ "$PGDATABASE" == *test* ]]; then
  log "ERROR: Refusing to deploy with test database PGDATABASE=$PGDATABASE"
  exit 1
fi

# Prevent simultaneous deployment runs
exec 9>"$LOCK_FILE"
if ! flock -n 9; then
  log "ERROR: Another deployment is currently running ($LOCK_FILE)"
  exit 1
fi

mkdir -p "$RELEASES_DIR"

PREVIOUS_TARGET=""
if [[ -L "$CURRENT_LINK" ]]; then
  PREVIOUS_TARGET="$(readlink -f "$CURRENT_LINK")"
  log "Current release: $PREVIOUS_TARGET"
else
  log "No previous release found (first deployment)."
fi

TIMESTAMP="$(date -u +%Y%m%d%H%M%S)"
RELEASE_DIR="$RELEASES_DIR/$TIMESTAMP"

# 2. Fetch approved branch (non-destructive fast-forward update)
log "Fetching branch $BRANCH..."
git -C "$REPO_DIR" fetch origin "$BRANCH"
git -C "$REPO_DIR" checkout "$BRANCH"
git -C "$REPO_DIR" pull --ff-only origin "$BRANCH"

log "Preparing release directory $RELEASE_DIR..."
mkdir -p "$RELEASE_DIR"
git -C "$REPO_DIR" archive "$BRANCH" | tar -x -C "$RELEASE_DIR"

# 3. Install dependencies from lockfiles (do NOT pass backend secrets to frontend build)
log "Installing backend production dependencies..."
npm --prefix "$RELEASE_DIR/backend" ci --omit=dev

log "Installing frontend dependencies (including devDependencies for Vite/TypeScript build)..."
npm --prefix "$RELEASE_DIR/frontend" ci --include=dev

# 4. Build frontend
log "Building frontend production bundle..."
npm --prefix "$RELEASE_DIR/frontend" run build

# 5. Verify build before activating release
if [[ ! -s "$RELEASE_DIR/frontend/dist/index.html" ]]; then
  log "ERROR: Frontend build verification failed (missing dist/index.html). Keeping current release."
  exit 1
fi

# 6. Back up database before applying migrations
if [[ -x "$BACKUP_SCRIPT" ]]; then
  log "Running pre-migration backup..."
  "$BACKUP_SCRIPT"
else
  log "ERROR: Backup script not executable at $BACKUP_SCRIPT — aborting to avoid unbacked migration."
  exit 1
fi

# 7. Apply existing database migrations safely
log "Applying database migrations..."
node --env-file="$ENV_FILE" "$RELEASE_DIR/backend/db/migrate.js"

# 8. Activate new release atomically
log "Activating release $TIMESTAMP..."
ln -sfn "$RELEASE_DIR" "$CURRENT_LINK.next"
mv -Tf "$CURRENT_LINK.next" "$CURRENT_LINK"

rollback() {
  if [[ -n "$PREVIOUS_TARGET" && -d "$PREVIOUS_TARGET" ]]; then
    log "ROLLBACK: Restoring previous release $PREVIOUS_TARGET..."
    ln -sfn "$PREVIOUS_TARGET" "$CURRENT_LINK.next"
    mv -Tf "$CURRENT_LINK.next" "$CURRENT_LINK"
    sudo systemctl restart "$SERVICE_NAME" || true
  else
    log "No previous release available to roll back to (first deployment)."
  fi
}

# 9. Restart backend systemd service
log "Restarting $SERVICE_NAME..."
if ! sudo systemctl restart "$SERVICE_NAME"; then
  rollback
  log "ERROR: Failed to restart $SERVICE_NAME."
  exit 1
fi

# 10. Verify backend health and readiness
sleep 2
if ! curl -fsS --max-time 5 "$HEALTH_URL" >/dev/null; then
  rollback
  log "ERROR: Backend health check failed ($HEALTH_URL)."
  exit 1
fi

if ! curl -fsS --max-time 5 "$READY_URL" >/dev/null; then
  rollback
  log "ERROR: Backend readiness check failed ($READY_URL)."
  exit 1
fi

log "Backend deployment verified (health + readiness OK)."

# 11. Public website verification (only when explicitly configured; never trust default Nginx page)
if [[ -n "$PUBLIC_CHECK_URL" ]]; then
  if curl -fsS --max-time 8 "$PUBLIC_CHECK_URL" | grep -q "Vibhav Patel | Web Developer"; then
    log "Public website verified at $PUBLIC_CHECK_URL."
  else
    log "WARNING: Public check at $PUBLIC_CHECK_URL did not match expected portfolio HTML. Verify Nginx and SSL."
  fi
else
  log "NOTE: Public website check skipped (set PUBLIC_CHECK_URL=https://vibhavpatel.site after Nginx and SSL are configured)."
fi

# Keep only the most recent N releases (never touches persistent uploads or backups)
OLD_RELEASES="$(ls -1dt "$RELEASES_DIR"/* 2>/dev/null | tail -n +"$((KEEP_RELEASES + 1))" || true)"
if [[ -n "$OLD_RELEASES" ]]; then
  while IFS= read -r dir; do
    [[ "$dir" == "$RELEASES_DIR/"* && "$dir" != "$PREVIOUS_TARGET" && "$dir" != "$RELEASE_DIR" ]] && rm -rf "$dir"
  done <<< "$OLD_RELEASES"
fi

log "SUCCESS: Release $TIMESTAMP deployed."
