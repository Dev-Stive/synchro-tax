#!/usr/bin/env bash
# scripts/generate-openapi.sh — Exporte la spec OpenAPI depuis l'API en cours.
# Usage : bash scripts/generate-openapi.sh
# Prérequis : l'API tourne (pnpm dev)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

[ -f .env ] && { set -a; . .env; set +a; }
URL="${API_PUBLIC_URL:-http://localhost:3001}"
OUT="packages/contracts/openapi.json"

echo "[openapi] attente de $URL/docs-json..."
for i in $(seq 1 30); do
  if curl -sf "$URL/docs-json" -o "$OUT"; then
    echo "✓ OpenAPI exporté → $OUT ($(wc -c < "$OUT") octets)"
    exit 0
  fi
  sleep 1
done

echo "✗ API non joignable sur $URL (lancez 'pnpm dev' d'abord)" >&2
exit 1