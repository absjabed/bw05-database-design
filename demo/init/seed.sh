#!/usr/bin/env bash
# Seeds the BW05Demo database. Started by the "seed" service in docker-compose.yml.
# Safe to run again: it does nothing when the database is already seeded.
#
# This file must keep LF line endings (it runs inside a Linux container).

set -euo pipefail

HOST="${SQL_HOST:-sql}"
INIT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

fail() {
  echo "SEED FAILED: $*" >&2
  exit 1
}

[ -n "${MSSQL_SA_PASSWORD:-}" ] || fail "MSSQL_SA_PASSWORD is not set. Check the .env file."

# Find sqlcmd. The newer tools (mssql-tools18) encrypt the connection by default,
# so they need -C to trust the container's self-signed certificate.
if [ -x /opt/mssql-tools18/bin/sqlcmd ]; then
  SQLCMD=/opt/mssql-tools18/bin/sqlcmd
  TRUST_FLAG="-C"
elif [ -x /opt/mssql-tools/bin/sqlcmd ]; then
  SQLCMD=/opt/mssql-tools/bin/sqlcmd
  TRUST_FLAG=""
else
  fail "sqlcmd was not found in the image."
fi

# -b: return an error code when a statement fails.   -I: QUOTED_IDENTIFIER ON.
run_sql() {
  # TRUST_FLAG is left unquoted on purpose: it is either "-C" or nothing.
  "$SQLCMD" $TRUST_FLAG -S "$HOST" -U sa -P "$MSSQL_SA_PASSWORD" -b -I "$@"
}

# ---- 1. Wait for the server -------------------------------------------------
echo "Waiting for SQL Server on host '$HOST' ..."
attempt=0
until run_sql -l 5 -Q "SELECT 1" > /dev/null 2>&1; do
  attempt=$((attempt + 1))
  if [ "$attempt" -ge 60 ]; then
    fail "SQL Server did not accept the sa login after 2 minutes. Check 'docker compose logs sql'. If the password in .env was changed after the first start, run 'docker compose down -v' and start again."
  fi
  sleep 2
done
echo "SQL Server is up."

# ---- 2. Already seeded? (marker row in dbo.SeedInfo) -------------------------
state=""
attempt=0
while :; do
  # While the database is still starting up the check itself can fail: that counts as "wait".
  if out="$(run_sql -i "$INIT_DIR/00-check-seeded.sql" 2>&1)"; then
    case "$out" in
      *BW05_STATE=DONE*)    state="DONE" ;;
      *BW05_STATE=PARTIAL*) state="PARTIAL" ;;
      *BW05_STATE=BROKEN*)  state="BROKEN" ;;
      *BW05_STATE=NONE*)    state="NONE" ;;
      *BW05_STATE=WAIT*)    state="WAIT" ;;
      *) fail "Unexpected answer from 00-check-seeded.sql: $out" ;;
    esac
  else
    state="WAIT"
  fi
  [ "$state" = "WAIT" ] || break
  attempt=$((attempt + 1))
  if [ "$attempt" -ge 60 ]; then
    fail "Database BW05Demo exists but did not come online after 2 minutes. Last answer: $out. To start clean: 'docker compose down -v', then 'docker compose up -d'."
  fi
  sleep 2
done

if [ "$state" = "DONE" ]; then
  echo "Database BW05Demo is already seeded. Nothing to do."
  echo "SEED COMPLETE (already seeded)"
  exit 0
fi

if [ "$state" = "PARTIAL" ]; then
  echo "Found an unfinished BW05Demo database. It is dropped and seeded again."
fi

if [ "$state" = "BROKEN" ]; then
  echo "Found a damaged BW05Demo database (Docker probably stopped in the middle of seeding). It is dropped and seeded again."
fi

# ---- 3. Run the SQL files in order ------------------------------------------
started=$(date +%s)

for file in 01-schema.sql 02-seed.sql 03-indexes-and-finish.sql; do
  echo
  echo "==== $file ===="
  run_sql -i "$INIT_DIR/$file" \
    || fail "$file stopped with an error (see above). To start clean: 'docker compose down -v', then 'docker compose up -d'."
done

# ---- 4. Confirm the marker row is there -------------------------------------
out="$(run_sql -i "$INIT_DIR/00-check-seeded.sql")" \
  || fail "Could not confirm the seed marker."
case "$out" in
  *BW05_STATE=DONE*) ;;
  *) fail "The SQL files ran, but the seed marker row is missing." ;;
esac

elapsed=$(( $(date +%s) - started ))
echo
echo "SEED COMPLETE in ${elapsed} seconds. Database BW05Demo is ready. See README.md to connect from SSMS."
