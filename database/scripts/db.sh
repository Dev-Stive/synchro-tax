#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
: "${DATABASE_URL:?DATABASE_URL must point to an empty PostgreSQL 16 database}"
export PGOPTIONS="${PGOPTIONS:--c search_path=public,extensions}"
PSQL=(psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -X)

ensure_ledger() {
  "${PSQL[@]}" -c "CREATE SCHEMA IF NOT EXISTS guc_migrations; CREATE TABLE IF NOT EXISTS guc_migrations.applied (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())"
}

applied() {
  "${PSQL[@]}" -tA -c "SELECT 1 FROM guc_migrations.applied WHERE version = '$1'"
}

cmd_up() {
  ensure_ledger
  for f in "$ROOT"/migrations/[0-9]*.sql; do
    v="$(basename "$f" .sql)"
    if [ -z "$(applied "$v")" ]; then
      echo "up   $v"
      "${PSQL[@]}" --single-transaction -f "$f"
      "${PSQL[@]}" -c "INSERT INTO guc_migrations.applied (version) VALUES ('$v')"
    fi
  done
}

cmd_down() {
  ensure_ledger
  for f in $(ls -r "$ROOT"/migrations/down/[0-9]*.down.sql); do
    v="$(basename "$f" .down.sql)"
    if [ -n "$(applied "$v")" ]; then
      echo "down $v"
      "${PSQL[@]}" --single-transaction -f "$f"
      "${PSQL[@]}" -c "DELETE FROM guc_migrations.applied WHERE version = '$v'"
    fi
  done
}

cmd_seed() {
  for f in "$ROOT"/seeds/reference/*.sql; do
    echo "seed $(basename "$f")"
    "${PSQL[@]}" --single-transaction -f "$f"
  done
  if [ "${1:-}" = "--dev" ]; then
    for f in "$ROOT"/seeds/dev/*.sql; do
      echo "seed $(basename "$f")"
      "${PSQL[@]}" --single-transaction -f "$f"
    done
  fi
}

cmd_test() {
  if [ "$("${PSQL[@]}" -tA -c "SELECT count(*) FROM users")" != "0" ]; then
    echo "refused: the test suite needs a database holding the reference seed only (found users). Run: db.sh down && db.sh up && db.sh seed"
    exit 2
  fi
  status=0
  for f in "$ROOT"/tests/[0-9]*.sql; do
    if "${PSQL[@]}" -f "$f" >/tmp/guc_test_out.txt 2>&1; then
      echo "PASS $(basename "$f")"
    else
      echo "FAIL $(basename "$f")"
      cat /tmp/guc_test_out.txt
      status=1
    fi
  done
  exit $status
}

case "${1:-}" in
  up) cmd_up ;;
  down) cmd_down ;;
  seed) shift; cmd_seed "$@" ;;
  test) cmd_test ;;
  test-concurrency) exec "$ROOT/tests/concurrency.sh" ;;
  reset) cmd_down; cmd_up; shift; cmd_seed "$@" ;;
  *) echo "usage: db.sh up | down | seed [--dev] | test | test-concurrency | reset [--dev]"; exit 2 ;;
esac
