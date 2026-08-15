#!/usr/bin/env bash
# Snapshot the live study database off the VM and pull it into this repo.
#
#   ./scripts/snapshot.sh          → snapshots/companion-YYYYMMDD-HHMM.db + companion-latest.db
#   ./scripts/snapshot.sh --query  → also runs analysis.sql against the fresh snapshot
#
# Requires an ssh alias `companion-vm` (see ~/.ssh/config). Uses SQLite's
# online backup API, NOT cp — the DB runs in WAL mode and a raw copy can be
# torn mid-write.

set -euo pipefail

REMOTE_HOST="companion-vm"
REMOTE_DB="/home/deploy/companion-server/companion.db"
REMOTE_TMP="/tmp/companion-snapshot-$$.db"

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SNAP_DIR="$REPO_DIR/snapshots"
STAMP="$(date +%Y%m%d-%H%M)"
DEST="$SNAP_DIR/companion-$STAMP.db"
LATEST="$SNAP_DIR/companion-latest.db"

mkdir -p "$SNAP_DIR"

echo "==> Creating consistent snapshot on $REMOTE_HOST"
ssh "$REMOTE_HOST" bash -s -- "$REMOTE_DB" "$REMOTE_TMP" <<'REMOTE'
set -euo pipefail
SRC="$1"; DST="$2"
[ -f "$SRC" ] || { echo "no database at $SRC" >&2; exit 1; }
if command -v sqlite3 >/dev/null 2>&1; then
  sqlite3 "$SRC" ".backup '$DST'"
else
  # sqlite3 CLI absent — use the better-sqlite3 already installed for the server
  cd /home/deploy/companion-server
  node -e '
    const Database = require("better-sqlite3");
    const db = new Database(process.argv[1], { readonly: true });
    db.backup(process.argv[2])
      .then(() => { db.close(); process.exit(0); })
      .catch(e => { console.error(e); process.exit(1); });
  ' "$SRC" "$DST"
fi
REMOTE

echo "==> Pulling snapshot"
scp -q "$REMOTE_HOST:$REMOTE_TMP" "$DEST"
ssh "$REMOTE_HOST" "rm -f '$REMOTE_TMP'"

# The backup inherits WAL mode from the live DB, so every local read would
# spawn -wal/-shm sidecars. Switch the snapshot to rollback journalling so each
# one stays a single self-contained file you can archive or hand over as-is.
sqlite3 "$DEST" "PRAGMA journal_mode=DELETE;" >/dev/null 2>&1 || true

rm -f "$LATEST" "$LATEST-wal" "$LATEST-shm"
cp "$DEST" "$LATEST"

SIZE="$(du -h "$DEST" | cut -f1)"
echo "==> Saved $DEST ($SIZE)"
echo "==> Also copied to $LATEST"

echo "==> Row counts"
sqlite3 "$LATEST" \
  "SELECT 'participants', COUNT(*) FROM participants
   UNION ALL SELECT 'day_log', COUNT(*) FROM day_log;" 2>/dev/null \
  || echo "    (install the sqlite3 CLI locally to see counts: brew install sqlite)"

if [ "${1:-}" = "--query" ]; then
  echo "==> Running analysis.sql"
  sqlite3 -header -column "$LATEST" < "$REPO_DIR/analysis.sql"
fi
