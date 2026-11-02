#!/bin/bash
# create-oauth-scaffold.sh
# Crée l'arborescence OAuth complète — 23 fichiers + 1 migration.
# À exécuter depuis la RACINE du repo (/home/steve-junior/GUC).

set -euo pipefail

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[0;33m'
NC='\033[0m'

API_ROOT="apps/api/src"

echo -e "${BLUE}════════════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}  OAuth scaffold — création des ressources${NC}"
echo -e "${BLUE}════════════════════════════════════════════════════════════${NC}"

# ── 1. Dossiers ────────────────────────────────────────────────────────
echo -e "${YELLOW}[1/3] Création des dossiers...${NC}"
mkdir -p "$API_ROOT/features/auth/oauth/providers"

# ── 2. Fichiers OAuth ──────────────────────────────────────────────────
echo -e "${YELLOW}[2/3] Création des fichiers (vides)...${NC}"

# Core module
touch "$API_ROOT/features/auth/oauth/oauth.module.ts"
touch "$API_ROOT/features/auth/oauth/oauth.controller.ts"
touch "$API_ROOT/features/auth/oauth/oauth.controller.spec.ts"
touch "$API_ROOT/features/auth/oauth/oauth.dto.ts"
touch "$API_ROOT/features/auth/oauth/oauth.service.ts"
touch "$API_ROOT/features/auth/oauth/oauth.service.spec.ts"
touch "$API_ROOT/features/auth/oauth/oauth.repository.ts"
touch "$API_ROOT/features/auth/oauth/oauth.repository.spec.ts"

# Providers
touch "$API_ROOT/features/auth/oauth/providers/base.provider.ts"
touch "$API_ROOT/features/auth/oauth/providers/google.provider.ts"
touch "$API_ROOT/features/auth/oauth/providers/google.provider.spec.ts"
touch "$API_ROOT/features/auth/oauth/providers/github.provider.ts"
touch "$API_ROOT/features/auth/oauth/providers/github.provider.spec.ts"
touch "$API_ROOT/features/auth/oauth/providers/microsoft.provider.ts"
touch "$API_ROOT/features/auth/oauth/providers/apple.provider.ts"

# Use-cases
touch "$API_ROOT/features/auth/use-cases/oauth-callback.use-case.ts"
touch "$API_ROOT/features/auth/use-cases/oauth-callback.use-case.spec.ts"
touch "$API_ROOT/features/auth/use-cases/oauth-link.use-case.ts"
touch "$API_ROOT/features/auth/use-cases/oauth-link.use-case.spec.ts"
touch "$API_ROOT/features/auth/use-cases/oauth-unlink.use-case.ts"
touch "$API_ROOT/features/auth/use-cases/oauth-unlink.use-case.spec.ts"

# Migration
touch "$API_ROOT/database/migrations/0025_user_identity_providers.sql"

# ── 3. Récap ───────────────────────────────────────────────────────────
echo -e "${YELLOW}[3/3] Fichiers créés :${NC}"
find "$API_ROOT/features/auth/oauth" -type f | sort
echo "  $API_ROOT/features/auth/use-cases/oauth-*.ts"
echo "  $API_ROOT/database/migrations/0025_user_identity_providers.sql"

echo ""
echo -e "${GREEN}════════════════════════════════════════════════════════════${NC}"
echo -e "${GREEN}  ✅ Scaffold créé — 23 fichiers + 1 migration${NC}"
echo -e "${GREEN}════════════════════════════════════════════════════════════${NC}"
echo ""
echo -e "${YELLOW}⚠️  Prochaines étapes (dans l'ordre) :${NC}"
echo "  1. Appliquer les additions à env.ts (Section 2)"
echo "  2. Appliquer les additions à configuration.ts (Section 3)"
echo "  3. Appliquer les additions à auth.module.ts (Section 4)"
echo "  4. Appliquer les additions à openapi.ts (Section 5)"
echo "  5. Copier la migration SQL (Section 6)"
echo "  6. Mettre à jour .env.example (Section 7)"
echo "  7. Générer les fichiers un par un (vagues V0 → V6)"