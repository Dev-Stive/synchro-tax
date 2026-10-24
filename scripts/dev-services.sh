#!/usr/bin/env bash
# Rôle : Lance les 4 services FastAPI en parallèle (appelé par pnpm dev:services).
# 
# Dépend de :
#   - package.json
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

[ -f .env ] && { set -a; . .env; set +a; }

PIDS=()
cleanup() {
  echo ""
  echo "[services] arrêt..."
  for pid in "${PIDS[@]:-}"; do kill "$pid" 2>/dev/null || true; done
  wait 2>/dev/null || true
}
trap cleanup EXIT INT TERM

start() {
  local svc="$1" port="$2"
  local dir="apps/services/$svc"
  if [ -f "$dir/pyproject.toml" ]; then
    echo "[services] $svc → http://localhost:$port"
    (cd "$dir" && uv run uvicorn app.main:app --reload --host 0.0.0.0 --port "$port") &
    PIDS+=($!)
  else
    echo "[services] $svc — pyproject.toml absent, ignoré"
  fi
}

start tax-engine 8001
start document-intelligence 8002
start reconciliation 8003
start pdf-renderer 8004

wait
