#!/usr/bin/env bash
# scripts/dev.sh — Lance API + web + services FastAPI en parallèle.
# Usage : bash scripts/dev.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

[ -f .env ] || { echo "✗ .env manquant — lancez scripts/setup.sh" >&2; exit 1; }
set -a; . .env; set +a

PIDS=()
cleanup() {
  echo ""
  echo "[dev] arrêt des process..."
  for pid in "${PIDS[@]:-}"; do kill "$pid" 2>/dev/null || true; done
  wait 2>/dev/null || true
}
trap cleanup EXIT INT TERM

# 1. Services FastAPI
if command -v uv >/dev/null; then
  i=1
  for svc in tax-engine document-intelligence reconciliation pdf-renderer; do
    if [ -f "apps/services/$svc/pyproject.toml" ]; then
      PORT=$((8000 + i))
      echo "[dev] $svc → http://localhost:$PORT"
      (cd "apps/services/$svc" && uv run uvicorn app.main:app \
        --reload --host 0.0.0.0 --port "$PORT") &
      PIDS+=($!)
      i=$((i + 1))
    fi
  done
fi

# 2. API + web (turbo orchestre les deux)
echo "[dev] API + web via turbo..."
pnpm turbo run dev