#!/usr/bin/env bash
# scripts/seed-db.sh — Migrations + seed de référence (+ démo en option).
# Usage : bash scripts/seed-db.sh [--dev]
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT/database"

[ -f .env ] || { echo "✗ database/.env manquant" >&2; exit 1; }
[ -x guc.sh ] || { echo "✗ database/guc.sh introuvable" >&2; exit 1; }

echo "[db] application des migrations..."
./guc.sh up

echo "[db] seed de référence..."
./guc.sh seed

if [ "${1:-}" = "--dev" ]; then
  echo "[db] seed de démonstration (Amina & Nguemo)..."
  ./guc.sh seed:dev
fi

echo "✓ Base initialisée"