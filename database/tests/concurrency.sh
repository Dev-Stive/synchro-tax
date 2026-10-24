#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
: "${DATABASE_URL:?DATABASE_URL must point to a server where a scratch database can be created}"
ADMIN_URL="$DATABASE_URL"
BASE="${DATABASE_URL%/*}"
SCRATCH="guc_concurrency_$$"

psql "$ADMIN_URL" -v ON_ERROR_STOP=1 -q -X -c "CREATE DATABASE $SCRATCH"
trap 'psql "$ADMIN_URL" -q -X -c "DROP DATABASE IF EXISTS $SCRATCH" >/dev/null' EXIT

export DATABASE_URL="$BASE/$SCRATCH"
"$ROOT/scripts/db.sh" up >/dev/null
"$ROOT/scripts/db.sh" seed >/dev/null
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -X -o /dev/null -f "$ROOT/tests/_fixtures.sql"

ORG=00000000-0000-0000-0000-00000000000a
for i in $(seq 1 25); do
  psql "$DATABASE_URL" -q -X -tA -c "SELECT next_sequence_value('$ORG', 'invoice', 2026)" >> /tmp/guc_seq_$$.txt &
done
wait
DISTINCT=$(sort -n /tmp/guc_seq_$$.txt | uniq | wc -l)
MAX=$(sort -n /tmp/guc_seq_$$.txt | tail -1)
rm -f /tmp/guc_seq_$$.txt
if [ "$DISTINCT" != "25" ] || [ "$MAX" != "25" ]; then
  echo "FAIL numbering: $DISTINCT distinct values, max $MAX"
  exit 1
fi
echo "PASS numbering: 25 concurrent callers received 25 distinct contiguous numbers"

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -X -o /dev/null <<SQL
INSERT INTO invoices (id, organization_id, party_id, subtotal, tax_total, total, created_by)
VALUES ('00000000-0000-0000-0000-000000000a99', '$ORG', '00000000-0000-0000-0000-0000000000f1', 100, 0, 100, '00000000-0000-0000-0000-0000000000a2');
INSERT INTO invoice_lines (organization_id, invoice_id, position, description, quantity, unit_price, line_net, line_tax)
VALUES ('$ORG', '00000000-0000-0000-0000-000000000a99', 1, 'x', 1, 100, 100, 0);
UPDATE invoices SET status = 'issued', number = 'INV-RACE-1', issued_at = now(), issued_by = '00000000-0000-0000-0000-0000000000a2' WHERE id = '00000000-0000-0000-0000-000000000a99';
SQL

PAY="INSERT INTO invoice_payments (organization_id, invoice_id, amount, paid_on, method, source, status, confirmed_at, created_by) VALUES ('$ORG', '00000000-0000-0000-0000-000000000a99', 60, CURRENT_DATE, 'cash', 'manual', 'confirmed', now(), '00000000-0000-0000-0000-0000000000a2')"
( psql "$DATABASE_URL" -q -X -c "BEGIN; $PAY; SELECT pg_sleep(2); COMMIT" >/dev/null 2>&1 ) &
sleep 0.6
if psql "$DATABASE_URL" -q -X -c "$PAY" >/dev/null 2>&1; then
  wait
  echo "FAIL overpayment race: second payment was accepted"
  exit 1
fi
wait
CONFIRMED=$(psql "$DATABASE_URL" -q -X -tA -c "SELECT COALESCE(sum(amount), 0) FROM invoice_payments WHERE invoice_id = '00000000-0000-0000-0000-000000000a99'")
if [ "$CONFIRMED" != "60.00" ]; then
  echo "FAIL overpayment race: confirmed total is $CONFIRMED"
  exit 1
fi
echo "PASS overpayment race: concurrent confirmations cannot exceed the invoice total"
