#!/usr/bin/env bash
# scripts/setup.sh — Onboarding d'un nouveau développeur.
# Usage : bash scripts/setup.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

BOLD=""; GREEN=""; YELLOW=""; RED=""; RESET=""
if [ -t 1 ]; then
  BOLD=$'\033[1m'; GREEN=$'\033[32m'; YELLOW=$'\033[33m'
  RED=$'\033[31m'; RESET=$'\033[0m'
fi
info() { printf "${BOLD}[setup]${RESET} %s\n" "$*"; }
ok()   { printf "${GREEN}✓${RESET} %s\n" "$*"; }
warn() { printf "${YELLOW}!${RESET} %s\n" "$*"; }
fail() { printf "${RED}✗${RESET} %s\n" "$*" >&2; exit 1; }

# ─── 1. Prérequis ─────────────────────────────────────────────────────────
info "Vérification des prérequis..."
command -v node >/dev/null || fail "Node.js introuvable (≥ 22 requis)"
NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]")
[ "$NODE_MAJOR" -ge 22 ] || fail "Node.js $NODE_MAJOR détecté, ≥ 22 requis"
command -v pnpm >/dev/null || fail "pnpm introuvable — 'corepack enable' puis réessayez"
command -v python3 >/dev/null || fail "python3 introuvable"
command -v uv >/dev/null       || warn "uv introuvable — services FastAPI indisponibles"
command -v psql >/dev/null     || warn "psql introuvable — tests SQL indisponibles"
command -v supabase >/dev/null || warn "supabase CLI introuvable — 'supabase link' manuel"
ok "Prérequis vérifiés"

# ─── 2. Fichier .env ──────────────────────────────────────────────────────
info "Fichier d'environnement..."
if [ ! -f .env ]; then
  [ -f .env.example ] || fail ".env.example introuvable"
  cp .env.example .env
  warn ".env créé — complétez les secrets avant 'pnpm dev'"
else
  ok ".env déjà présent"
fi

# ─── 3. Dépendances Node ──────────────────────────────────────────────────
info "Installation pnpm..."
if [ -f pnpm-lock.yaml ]; then
  pnpm install --frozen-lockfile
else
  pnpm install
fi
ok "Dépendances Node installées"

# ─── 4. Services Python ───────────────────────────────────────────────────
if command -v uv >/dev/null; then
  info "Synchronisation des services Python..."
  for svc in tax-engine document-intelligence reconciliation pdf-renderer; do
    if [ -f "apps/services/$svc/pyproject.toml" ]; then
      (cd "apps/services/$svc" && uv sync)
    fi
  done
  ok "Services Python synchronisés"
fi

# ─── 5. Base de données ───────────────────────────────────────────────────
info "Base de données..."
if [ -f database/.env ] && [ -f database/guc.sh ]; then
  (cd database && ./guc.sh up)
  (cd database && ./guc.sh seed)
  ok "Migrations + seed de référence appliqués"
else
  warn "database/.env absent — configurez database/ puis relancez"
fi

# ─── 6. Supabase (optionnel) ──────────────────────────────────────────────
if command -v supabase >/dev/null && [ -f database/.env ]; then
  REF=$(grep '^SUPABASE_PROJECT_REF=' database/.env 2>/dev/null | cut -d= -f2 || true)
  if [ -n "${REF:-}" ]; then
    info "Synchronisation Supabase ($REF)..."
    bash scripts/supabase-link.sh || warn "Supabase link échoué — à refaire manuellement"
  fi
fi

printf "\n${GREEN}${BOLD}Setup terminé.${RESET}\n"
printf "  → Complétez .env et database/.env si ce n'est pas fait\n"
printf "  → Lancez 'bash scripts/dev.sh' ou 'pnpm dev'\n"