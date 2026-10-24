#!/usr/bin/env bash
# scripts/build.sh — Build complet (Node + Python) pour CI/CD ou prod locale.
# Usage : bash scripts/build.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

[ -f .env ] && { set -a; . .env; set +a; }

echo "[build] workspaces Node (turbo)..."
pnpm turbo run build

if command -v uv >/dev/null; then
  for svc in tax-engine document-intelligence reconciliation pdf-renderer; do
    if [ -f "apps/services/$svc/pyproject.toml" ]; then
      echo "[build] service $svc..."
      (cd "apps/services/$svc" && uv build)
    fi
  done
fi

echo "✓ Build terminé"