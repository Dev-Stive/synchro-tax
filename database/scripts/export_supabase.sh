#!/usr/bin/env bash
# Exporte les migrations et les seeds vers l'unique projet CLI infrastructure/supabase.
# Usage : export_supabase.sh [dossier supabase, par défaut ../../infrastructure/supabase]
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGET="${1:-$ROOT/../infrastructure/supabase}"
mkdir -p "$TARGET/migrations"
shopt -s nullglob
for old in "$TARGET"/migrations/[0-9]*_*.sql; do
  rm -f -- "$old"
done
base=20261019000000
i=0
for f in "$ROOT"/migrations/[0-9]*.sql; do
  i=$((i + 1))
  stamp=$((base + i))
  name="$(basename "$f" .sql)"
  cp "$f" "$TARGET/migrations/${stamp}_${name#*_}.sql"
done
seed_files=("$ROOT"/seeds/reference/*.sql)
if ((${#seed_files[@]} == 0)); then
  echo "✗ aucun seed de référence dans $ROOT/seeds/reference" >&2
  exit 1
fi
cat "${seed_files[@]}" > "$TARGET/seed.sql"
echo "$i migrations et le seed de référence copiés dans $TARGET"
