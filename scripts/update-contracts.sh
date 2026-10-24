#!/usr/bin/env bash
# scripts/update-contracts.sh — Régénère les types TS depuis openapi.json.
# Usage : bash scripts/update-contracts.sh
# Prérequis : packages/contracts/openapi.json présent (scripts/generate-openapi.sh)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

IN="packages/contracts/openapi.json"
OUT="packages/contracts/src/api.ts"

[ -f "$IN" ] || { echo "✗ $IN manquant — lancez scripts/generate-openapi.sh" >&2; exit 1; }

echo "[contracts] génération des types TypeScript..."
pnpm dlx openapi-typescript "$IN" -o "$OUT"

echo "✓ Types générés dans $OUT"