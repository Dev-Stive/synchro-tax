#!/usr/bin/env bash
# Rôle : Build Python (uv build) de tous les services FastAPI (appelé par pnpm build:services).
# 
# Dépend de :
#   - package.json
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

for svc in tax-engine document-intelligence reconciliation pdf-renderer; do
  if [ -f "apps/services/$svc/pyproject.toml" ]; then
    echo "[build] $svc..."
    (cd "apps/services/$svc" && uv build)
  fi
done
echo "✓ Build des services terminé"
