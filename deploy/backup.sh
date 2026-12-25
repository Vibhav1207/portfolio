#!/usr/bin/env bash
# Daily PostgreSQL and persistent media backup script for Portfolio V2
# Uses flock locking, safe env parsing (no shell execution), temp files + atomic publish,
# restrictive permissions (0600), and configurable retention pruning.

set -euo pipefail

ENV_FILE="${ENV_FILE:-/etc/portfolio/backend.env}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/portfolio}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
LOCK_FILE="${LOCK_FILE:-/tmp/portfolio-backup.lock}"

log() { printf '[backup %s] %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"; }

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

[[ -r "$ENV_FILE" ]] || { log "ERROR: Cannot read $ENV_FILE (check owner root:portfolio and mode 0640)"; exit 1; }

exec 8>"$LOCK_FILE"
if ! flock -w 120 8; then
  log "ERROR: Timed out waiting for concurrent backup lock ($LOCK_FILE)"
  exit 1
fi

PGHOST="$(read_env_var PGHOST "$ENV_FILE")"
PGPORT="$(read_env_var PGPORT "$ENV_FILE")"
PGDATABASE="$(read_env_var PGDATABASE "$ENV_FILE")"
PGUSER="$(read_env_var PGUSER "$ENV_FILE")"
PGPASSWORD="$(read_env_var PGPASSWORD "$ENV_FILE")"
UPLOAD_DIR="$(read_env_var UPLOAD_DIR "$ENV_FILE")"

[[ -n "$PGDATABASE" && -n "$PGUSER" ]] || { log "ERROR: PGDATABASE and PGUSER must be set in $ENV_FILE"; exit 1; }
PGHOST="${PGHOST:-127.0.0.1}"
PGPORT="${PGPORT:-5432}"
UPLOAD_DIR="${UPLOAD_DIR:-/var/lib/portfolio/uploads}"

umask 077
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

TIMESTAMP="$(date -u +%Y%m%d_%H%M%S)_$$"
DB_TMP="$BACKUP_DIR/.db_${PGDATABASE}_${TIMESTAMP}.sql.gz.tmp"
DB_FINAL="$BACKUP_DIR/db_${PGDATABASE}_${TIMESTAMP}.sql.gz"
MEDIA_TMP="$BACKUP_DIR/.uploads_${TIMESTAMP}.tar.gz.tmp"
MEDIA_FINAL="$BACKUP_DIR/uploads_${TIMESTAMP}.tar.gz"

cleanup() {
  rm -f "$DB_TMP" "$MEDIA_TMP"
}
trap cleanup EXIT

log "Backing up PostgreSQL database $PGDATABASE..."
PGPASSWORD="$PGPASSWORD" pg_dump \
  -h "$PGHOST" \
  -p "$PGPORT" \
  -U "$PGUSER" \
  -d "$PGDATABASE" \
  --no-owner --no-privileges \
  | gzip -9 > "$DB_TMP"

[[ -s "$DB_TMP" ]] || { log "ERROR: Database backup archive is empty"; exit 1; }
chmod 600 "$DB_TMP"
mv -f "$DB_TMP" "$DB_FINAL"
log "Database backup saved: $DB_FINAL ($(du -h "$DB_FINAL" | cut -f1))"

if [[ -d "$UPLOAD_DIR" ]]; then
  log "Backing up persistent uploads from $UPLOAD_DIR..."
  tar -czf "$MEDIA_TMP" -C "$(dirname "$UPLOAD_DIR")" "$(basename "$UPLOAD_DIR")"
  [[ -s "$MEDIA_TMP" ]] || { log "ERROR: Media backup archive is empty"; exit 1; }
  chmod 600 "$MEDIA_TMP"
  mv -f "$MEDIA_TMP" "$MEDIA_FINAL"
  log "Media backup saved: $MEDIA_FINAL ($(du -h "$MEDIA_FINAL" | cut -f1))"
else
  log "WARNING: Upload directory $UPLOAD_DIR does not exist; skipped media backup."
fi

log "Pruning backups older than $RETENTION_DAYS days..."
find "$BACKUP_DIR" -maxdepth 1 -type f \( -name 'db_*.sql.gz' -o -name 'uploads_*.tar.gz' \) -mtime +"$RETENTION_DAYS" -delete

log "SUCCESS: Backup completed."
