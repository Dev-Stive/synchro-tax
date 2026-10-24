#!/usr/bin/env bash
# Télécharge TOUT depuis le sandbox Claude.
# - Multi-chemins : guc-apps (primaire) + guc-database (fallback) + docs/database (fallback)
# - generate_tree.py est en FILES : c'est le générateur de scaffold, pièce maîtresse
# - PROBE explore les répertoires générés si présents
#
# Usage :
#   ./download_all_guc.sh                    # saute les fichiers déjà présents
#   FORCE=1 ./download_all_guc.sh            # force le re-téléchargement de tout
#   PROBE=1 ./download_all_guc.sh            # explore aussi les chemins de scaffold
set -uo pipefail

ORG_ID="ef48f703-aef8-4481-b9dc-6eabf6cc4a22"
CONV_ID="b75b5f64-ab9a-4d95-a5f7-b2143a5e1d25"
BASE_URL="https://claude.ai/api/organizations/${ORG_ID}/conversations/${CONV_ID}/wiggle/download-file"

# ─── Chemins sur Claude ────────────────────────────────────────────────
APPS="/home/claude/guc-apps"                    # racine actuelle
APPS_DB="$APPS/database"                        # base migrée sous guc-apps
APPS_SCAFFOLD="$APPS/scaffold"                  # générateur d'arborescence
APPS_BACKEND="$APPS/backend"                    # NestJS (si déjà généré)
APPS_FRONTEND="$APPS/frontend"                  # Next.js (si déjà généré)
APPS_SERVICES="$APPS/services"                  # FastAPI (si déjà généré)
APPS_INFRA="$APPS/infrastructure"               # Docker, Supabase, etc.

SANDBOX="/home/claude/guc-database/database"    # ancien chemin (fallback)
ALT_DOCS="/home/claude/guc-database/docs/database"
ALT_ROOT="/home/claude/guc-database"

LOCAL="/home/steve-junior/GUC/database"         # destination locale

# ─── Cookies (session mise à jour du 21/10/2026 09:09) ─────────────────
COOKIE='sessionKey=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; sessionKeyV3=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; sessionKeyV3LC=1790269686641; sessionKeyLC=1790239608063; cf_clearance=fFXc17vozuv5iBxNUH_j9nDczqu3nkczK3bMivPGZEc-1792573786-1.2.1.1-YnqE5Uz8Oeo267ErGJn9OY5vHq_sWGErbUUuXM6orKmuIjF2ogf6zD9N1kLkWncC6fzVIOSqnt8GiJ47kwsFZ9tutDacfhCWvGsgaDtKuOzwgWsZTO.hO7I2ww1OU9_WmyMW9xWKQl31iia4K.XzW99womOxJ5_Vt4BJBF73yLva5ys7jcPivvQobnLZWAW7NQQtqfRXLDmZUQ89U5d4rbLRv1mpfdZKarYpSytg6TPBao_1w7siR; __cf_bm=r5he0UfMbdAQ6YlNKYYxcFnXEUDQA6gq__Sv7bfrnAQ-1792573786.8146598-1.0.1.1-xndvugcQs3j5DPz59JLWbA_SMfUTP8sgyo85fBRXZbiFfnCe3uDXO0bhYxmNZB3ylxkU4c2Tlj7y4BPQNLlGBx76hxY1w6m9Ha5R1ch3WjxQzJdterAMkjS1sEA03cX8; _cfuvid=rXpFrZSM1Wm5R2JdxrekH3wg8Zvxq2Fva._rT4W4Kds-1792573773.9198477-1.0.1.1-mhxE3gU76i_tayGCG4yUXeGHMwSgUf4NQFQ5u1e5m7Y; activitySessionId=33e6eff6-a924-4354-9e9c-b4f75e663805; ion-vk=9ded388e-778c-4dd8-a139-204dfef29011; _fbp=fb.1.1784224525198.38232696503472810; anthropic-device-id=878af38b-dade-43a5-af9d-cab1919fcd0e; CH-prefers-color-scheme=dark; lastActiveOrg=ef48f703-aef8-4481-b9dc-6eabf6cc4a22'

UA="Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:156.0) Gecko/20100101 Firefox/156.0"

# ────────────────────────────────────────────────────────────────────────
# Format : "local_rel||chemin1||chemin2||…"
# local_rel est TOUJOURS relatif à $LOCAL. Premier chemin qui répond 200 gagne.
# ────────────────────────────────────────────────────────────────────────

# ── Pièce maîtresse : le générateur de scaffold (FILES, obligatoire) ────
SCAFFOLD_FILES=(
  "scaffold/generate_tree.py||$APPS_SCAFFOLD/generate_tree.py"
  "scaffold/README.md||$APPS_SCAFFOLD/README.md"
  "scaffold/package.json||$APPS_SCAFFOLD/package.json"
  "scaffold/pyproject.toml||$APPS_SCAFFOLD/pyproject.toml"
  "scaffold/requirements.txt||$APPS_SCAFFOLD/requirements.txt"
)

# ── Base de données : 22 migrations UP ─────────────────────────────────
DB_UP=(
  "migrations/0001_foundation.sql||$APPS_DB/migrations/0001_foundation.sql||$SANDBOX/migrations/0001_foundation.sql"
  "migrations/0002_identity.sql||$APPS_DB/migrations/0002_identity.sql||$SANDBOX/migrations/0002_identity.sql"
  "migrations/0003_organizations_access.sql||$APPS_DB/migrations/0003_organizations_access.sql||$SANDBOX/migrations/0003_organizations_access.sql"
  "migrations/0004_accounting.sql||$APPS_DB/migrations/0004_accounting.sql||$SANDBOX/migrations/0004_accounting.sql"
  "migrations/0005_tax_reference.sql||$APPS_DB/migrations/0005_tax_reference.sql||$SANDBOX/migrations/0005_tax_reference.sql"
  "migrations/0006_invoicing.sql||$APPS_DB/migrations/0006_invoicing.sql||$SANDBOX/migrations/0006_invoicing.sql"
  "migrations/0007_tax_declarations.sql||$APPS_DB/migrations/0007_tax_declarations.sql||$SANDBOX/migrations/0007_tax_declarations.sql"
  "migrations/0008_payments_links.sql||$APPS_DB/migrations/0008_payments_links.sql||$SANDBOX/migrations/0008_payments_links.sql"
  "migrations/0009_platform.sql||$APPS_DB/migrations/0009_platform.sql||$SANDBOX/migrations/0009_platform.sql"
  "migrations/0010_guards_views.sql||$APPS_DB/migrations/0010_guards_views.sql||$SANDBOX/migrations/0010_guards_views.sql"
  "migrations/0011_row_level_security.sql||$APPS_DB/migrations/0011_row_level_security.sql||$SANDBOX/migrations/0011_row_level_security.sql"
  "migrations/0012_comments.sql||$APPS_DB/migrations/0012_comments.sql||$SANDBOX/migrations/0012_comments.sql"
  "migrations/0013_cemac_multicountry.sql||$APPS_DB/migrations/0013_cemac_multicountry.sql||$SANDBOX/migrations/0013_cemac_multicountry.sql"
  "migrations/0014_multicurrency.sql||$APPS_DB/migrations/0014_multicurrency.sql||$SANDBOX/migrations/0014_multicurrency.sql"
  "migrations/0015_integration_routing.sql||$APPS_DB/migrations/0015_integration_routing.sql||$SANDBOX/migrations/0015_integration_routing.sql"
  "migrations/0016_declarations_advanced.sql||$APPS_DB/migrations/0016_declarations_advanced.sql||$SANDBOX/migrations/0016_declarations_advanced.sql"
  "migrations/0017_treasury_ledger.sql||$APPS_DB/migrations/0017_treasury_ledger.sql||$SANDBOX/migrations/0017_treasury_ledger.sql"
  "migrations/0018_commerce_payroll.sql||$APPS_DB/migrations/0018_commerce_payroll.sql||$SANDBOX/migrations/0018_commerce_payroll.sql"
  "migrations/0019_channels_security.sql||$APPS_DB/migrations/0019_channels_security.sql||$SANDBOX/migrations/0019_channels_security.sql"
  "migrations/0020_app_platform.sql||$APPS_DB/migrations/0020_app_platform.sql||$SANDBOX/migrations/0020_app_platform.sql"
  "migrations/0021_rls_supabase_hardening.sql||$APPS_DB/migrations/0021_rls_supabase_hardening.sql||$SANDBOX/migrations/0021_rls_supabase_hardening.sql"
  "migrations/0022_comments_complete.sql||$APPS_DB/migrations/0022_comments_complete.sql||$SANDBOX/migrations/0022_comments_complete.sql"
)

# ── Base de données : 22 migrations DOWN ───────────────────────────────
DB_DOWN=(
  "migrations/down/0001_foundation.down.sql||$APPS_DB/migrations/down/0001_foundation.down.sql||$SANDBOX/migrations/down/0001_foundation.down.sql"
  "migrations/down/0002_identity.down.sql||$APPS_DB/migrations/down/0002_identity.down.sql||$SANDBOX/migrations/down/0002_identity.down.sql"
  "migrations/down/0003_organizations_access.down.sql||$APPS_DB/migrations/down/0003_organizations_access.down.sql||$SANDBOX/migrations/down/0003_organizations_access.down.sql"
  "migrations/down/0004_accounting.down.sql||$APPS_DB/migrations/down/0004_accounting.down.sql||$SANDBOX/migrations/down/0004_accounting.down.sql"
  "migrations/down/0005_tax_reference.down.sql||$APPS_DB/migrations/down/0005_tax_reference.down.sql||$SANDBOX/migrations/down/0005_tax_reference.down.sql"
  "migrations/down/0006_invoicing.down.sql||$APPS_DB/migrations/down/0006_invoicing.down.sql||$SANDBOX/migrations/down/0006_invoicing.down.sql"
  "migrations/down/0007_tax_declarations.down.sql||$APPS_DB/migrations/down/0007_tax_declarations.down.sql||$SANDBOX/migrations/down/0007_tax_declarations.down.sql"
  "migrations/down/0008_payments_links.down.sql||$APPS_DB/migrations/down/0008_payments_links.down.sql||$SANDBOX/migrations/down/0008_payments_links.down.sql"
  "migrations/down/0009_platform.down.sql||$APPS_DB/migrations/down/0009_platform.down.sql||$SANDBOX/migrations/down/0009_platform.down.sql"
  "migrations/down/0010_guards_views.down.sql||$APPS_DB/migrations/down/0010_guards_views.down.sql||$SANDBOX/migrations/down/0010_guards_views.down.sql"
  "migrations/down/0011_row_level_security.down.sql||$APPS_DB/migrations/down/0011_row_level_security.down.sql||$SANDBOX/migrations/down/0011_row_level_security.down.sql"
  "migrations/down/0012_comments.down.sql||$APPS_DB/migrations/down/0012_comments.down.sql||$SANDBOX/migrations/down/0012_comments.down.sql"
  "migrations/down/0013_cemac_multicountry.down.sql||$APPS_DB/migrations/down/0013_cemac_multicountry.down.sql||$SANDBOX/migrations/down/0013_cemac_multicountry.down.sql"
  "migrations/down/0014_multicurrency.down.sql||$APPS_DB/migrations/down/0014_multicurrency.down.sql||$SANDBOX/migrations/down/0014_multicurrency.down.sql"
  "migrations/down/0015_integration_routing.down.sql||$APPS_DB/migrations/down/0015_integration_routing.down.sql||$SANDBOX/migrations/down/0015_integration_routing.down.sql"
  "migrations/down/0016_declarations_advanced.down.sql||$APPS_DB/migrations/down/0016_declarations_advanced.down.sql||$SANDBOX/migrations/down/0016_declarations_advanced.down.sql"
  "migrations/down/0017_treasury_ledger.down.sql||$APPS_DB/migrations/down/0017_treasury_ledger.down.sql||$SANDBOX/migrations/down/0017_treasury_ledger.down.sql"
  "migrations/down/0018_commerce_payroll.down.sql||$APPS_DB/migrations/down/0018_commerce_payroll.down.sql||$SANDBOX/migrations/down/0018_commerce_payroll.down.sql"
  "migrations/down/0019_channels_security.down.sql||$APPS_DB/migrations/down/0019_channels_security.down.sql||$SANDBOX/migrations/down/0019_channels_security.down.sql"
  "migrations/down/0020_app_platform.down.sql||$APPS_DB/migrations/down/0020_app_platform.down.sql||$SANDBOX/migrations/down/0020_app_platform.down.sql"
  "migrations/down/0021_rls_supabase_hardening.down.sql||$APPS_DB/migrations/down/0021_rls_supabase_hardening.down.sql||$SANDBOX/migrations/down/0021_rls_supabase_hardening.down.sql"
  "migrations/down/0022_comments_complete.down.sql||$APPS_DB/migrations/down/0022_comments_complete.down.sql||$SANDBOX/migrations/down/0022_comments_complete.down.sql"
)

# ── Tests + scripts + seeds + README ───────────────────────────────────
DB_MISC=(
  "tests/_helpers.sql||$APPS_DB/tests/_helpers.sql||$SANDBOX/tests/_helpers.sql"
  "tests/_fixtures.sql||$APPS_DB/tests/_fixtures.sql||$SANDBOX/tests/_fixtures.sql"
  "tests/01_identity_access.sql||$APPS_DB/tests/01_identity_access.sql||$SANDBOX/tests/01_identity_access.sql"
  "tests/02_accounting.sql||$APPS_DB/tests/02_accounting.sql||$SANDBOX/tests/02_accounting.sql"
  "tests/03_invoicing.sql||$APPS_DB/tests/03_invoicing.sql||$SANDBOX/tests/03_invoicing.sql"
  "tests/04_tax_declarations.sql||$APPS_DB/tests/04_tax_declarations.sql||$SANDBOX/tests/04_tax_declarations.sql"
  "tests/05_payments.sql||$APPS_DB/tests/05_payments.sql||$SANDBOX/tests/05_payments.sql"
  "tests/06_platform_audit.sql||$APPS_DB/tests/06_platform_audit.sql||$SANDBOX/tests/06_platform_audit.sql"
  "tests/07_row_level_security.sql||$APPS_DB/tests/07_row_level_security.sql||$SANDBOX/tests/07_row_level_security.sql"
  "tests/08_cemac_multicurrency.sql||$APPS_DB/tests/08_cemac_multicurrency.sql||$SANDBOX/tests/08_cemac_multicurrency.sql"
  "tests/09_integration_routing.sql||$APPS_DB/tests/09_integration_routing.sql||$SANDBOX/tests/09_integration_routing.sql"
  "tests/10_ledger_treasury_commerce.sql||$APPS_DB/tests/10_ledger_treasury_commerce.sql||$SANDBOX/tests/10_ledger_treasury_commerce.sql"
  "tests/concurrency.sh||$APPS_DB/tests/concurrency.sh||$SANDBOX/tests/concurrency.sh"

  "scripts/db.sh||$APPS_DB/scripts/db.sh||$SANDBOX/scripts/db.sh"
  "scripts/reset_local.sh||$APPS_DB/scripts/reset_local.sh||$SANDBOX/scripts/reset_local.sh"
  "scripts/verify_rollbacks.sh||$APPS_DB/scripts/verify_rollbacks.sh||$SANDBOX/scripts/verify_rollbacks.sh"
  "scripts/generate_down.py||$APPS_DB/scripts/generate_down.py||$SANDBOX/scripts/generate_down.py"
  "scripts/generate_comments.py||$APPS_DB/scripts/generate_comments.py||$SANDBOX/scripts/generate_comments.py"
  "scripts/generate_docs.py||$APPS_DB/scripts/generate_docs.py||$SANDBOX/scripts/generate_docs.py"
  "scripts/annotate_migrations.py||$APPS_DB/scripts/annotate_migrations.py||$SANDBOX/scripts/annotate_migrations.py"
  "scripts/descriptions.py||$APPS_DB/scripts/descriptions.py||$SANDBOX/scripts/descriptions.py"
  "scripts/export_supabase.sh||$APPS_DB/scripts/export_supabase.sh||$SANDBOX/scripts/export_supabase.sh"

  "seeds/reference/001_reference_data.sql||$APPS_DB/seeds/reference/001_reference_data.sql||$SANDBOX/seeds/reference/001_reference_data.sql"
  "seeds/dev/001_demo_amina_nguemo.sql||$APPS_DB/seeds/dev/001_demo_amina_nguemo.sql||$SANDBOX/seeds/dev/001_demo_amina_nguemo.sql"

  "README.md||$APPS_DB/README.md||$SANDBOX/README.md||$APPS/README.md"
)

# ── Docs 01→09 (double chemin docs/database) ───────────────────────────
DB_DOCS=(
  "docs/01-hypotheses-et-decisions.md||$APPS_DB/docs/01-hypotheses-et-decisions.md||$SANDBOX/docs/01-hypotheses-et-decisions.md||$ALT_DOCS/01-hypotheses-et-decisions.md"
  "docs/02-glossaire.md||$APPS_DB/docs/02-glossaire.md||$SANDBOX/docs/02-glossaire.md||$ALT_DOCS/02-glossaire.md"
  "docs/03-diagrammes-erd.md||$APPS_DB/docs/03-diagrammes-erd.md||$SANDBOX/docs/03-diagrammes-erd.md||$ALT_DOCS/03-diagrammes-erd.md"
  "docs/04-dictionnaire-donnees.md||$APPS_DB/docs/04-dictionnaire-donnees.md||$SANDBOX/docs/04-dictionnaire-donnees.md||$ALT_DOCS/04-dictionnaire-donnees.md"
  "docs/05-integrite-securite.md||$APPS_DB/docs/05-integrite-securite.md||$SANDBOX/docs/05-integrite-securite.md||$ALT_DOCS/05-integrite-securite.md"
  "docs/06-matrice-uc-tables.md||$APPS_DB/docs/06-matrice-uc-tables.md||$SANDBOX/docs/06-matrice-uc-tables.md||$ALT_DOCS/06-matrice-uc-tables.md"
  "docs/07-tests.md||$APPS_DB/docs/07-tests.md||$SANDBOX/docs/07-tests.md||$ALT_DOCS/07-tests.md"
  "docs/08-plateforme-applications-et-integrations.md||$APPS_DB/docs/08-plateforme-applications-et-integrations.md||$SANDBOX/docs/08-plateforme-applications-et-integrations.md||$ALT_DOCS/08-plateforme-applications-et-integrations.md"
  "docs/09-deploiement-supabase.md||$APPS_DB/docs/09-deploiement-supabase.md||$SANDBOX/docs/09-deploiement-supabase.md||$ALT_DOCS/09-deploiement-supabase.md"
)

# ── 15 diagrammes Mermaid ──────────────────────────────────────────────
DB_DIAGRAMS=(
  "diagrams/erd_complet.mmd||$APPS_DB/diagrams/erd_complet.mmd||$SANDBOX/diagrams/erd_complet.mmd||$ALT_ROOT/diagrams/erd_complet.mmd"
  "diagrams/erd_identite.mmd||$APPS_DB/diagrams/erd_identite.mmd||$SANDBOX/diagrams/erd_identite.mmd||$ALT_ROOT/diagrams/erd_identite.mmd"
  "diagrams/erd_reference.mmd||$APPS_DB/diagrams/erd_reference.mmd||$SANDBOX/diagrams/erd_reference.mmd||$ALT_ROOT/diagrams/erd_reference.mmd"
  "diagrams/erd_organisations.mmd||$APPS_DB/diagrams/erd_organisations.mmd||$SANDBOX/diagrams/erd_organisations.mmd||$ALT_ROOT/diagrams/erd_organisations.mmd"
  "diagrams/erd_comptabilite.mmd||$APPS_DB/diagrams/erd_comptabilite.mmd||$SANDBOX/diagrams/erd_comptabilite.mmd||$ALT_ROOT/diagrams/erd_comptabilite.mmd"
  "diagrams/erd_facturation.mmd||$APPS_DB/diagrams/erd_facturation.mmd||$SANDBOX/diagrams/erd_facturation.mmd||$ALT_ROOT/diagrams/erd_facturation.mmd"
  "diagrams/erd_fiscalite.mmd||$APPS_DB/diagrams/erd_fiscalite.mmd||$SANDBOX/diagrams/erd_fiscalite.mmd||$ALT_ROOT/diagrams/erd_fiscalite.mmd"
  "diagrams/erd_declarations.mmd||$APPS_DB/diagrams/erd_declarations.mmd||$SANDBOX/diagrams/erd_declarations.mmd||$ALT_ROOT/diagrams/erd_declarations.mmd"
  "diagrams/erd_paiements.mmd||$APPS_DB/diagrams/erd_paiements.mmd||$SANDBOX/diagrams/erd_paiements.mmd||$ALT_ROOT/diagrams/erd_paiements.mmd"
  "diagrams/erd_ledger.mmd||$APPS_DB/diagrams/erd_ledger.mmd||$SANDBOX/diagrams/erd_ledger.mmd||$ALT_ROOT/diagrams/erd_ledger.mmd"
  "diagrams/erd_tresorerie.mmd||$APPS_DB/diagrams/erd_tresorerie.mmd||$SANDBOX/diagrams/erd_tresorerie.mmd||$ALT_ROOT/diagrams/erd_tresorerie.mmd"
  "diagrams/erd_paie.mmd||$APPS_DB/diagrams/erd_paie.mmd||$SANDBOX/diagrams/erd_paie.mmd||$ALT_ROOT/diagrams/erd_paie.mmd"
  "diagrams/erd_integrations.mmd||$APPS_DB/diagrams/erd_integrations.mmd||$SANDBOX/diagrams/erd_integrations.mmd||$ALT_ROOT/diagrams/erd_integrations.mmd"
  "diagrams/erd_applications.mmd||$APPS_DB/diagrams/erd_applications.mmd||$SANDBOX/diagrams/erd_applications.mmd||$ALT_ROOT/diagrams/erd_applications.mmd"
  "diagrams/erd_plateforme.mmd||$APPS_DB/diagrams/erd_plateforme.mmd||$SANDBOX/diagrams/erd_plateforme.mmd||$ALT_ROOT/diagrams/erd_plateforme.mmd"
)

# ── Optionnels (créés localement, 404 toléré) ──────────────────────────
OPTIONAL_FILES=(
  "guc.sh||$APPS_DB/guc.sh||$APPS/guc.sh||$ALT_ROOT/guc.sh||$ALT_ROOT/database/guc.sh"
  "scripts/refresh_all.sh||$APPS_DB/scripts/refresh_all.sh||$SANDBOX/scripts/refresh_all.sh"
  "docker-compose.yml||$APPS_DB/docker-compose.yml||$APPS/docker-compose.yml||$ALT_ROOT/docker-compose.yml"
  ".gitignore||$APPS_DB/.gitignore||$APPS/.gitignore||$ALT_ROOT/.gitignore"
  ".env.example||$APPS_DB/.env.example||$APPS/.env.example||$ALT_ROOT/.env.example"
  "CHANGELOG.md||$APPS_DB/CHANGELOG.md||$APPS/CHANGELOG.md"
  "CONTRIBUTING.md||$APPS_DB/CONTRIBUTING.md||$APPS/CONTRIBUTING.md"
  "LICENSE||$APPS_DB/LICENSE||$APPS/LICENSE"
  "tests/11_app_platform.sql||$APPS_DB/tests/11_app_platform.sql||$SANDBOX/tests/11_app_platform.sql"
  "docs/00-sources-et-versionnage.md||$APPS_DB/docs/00-sources-et-versionnage.md||$ALT_DOCS/00-sources-et-versionnage.md"
)

# ── PROBE : scaffold déjà généré sur Claude ? ──────────────────────────
PROBE_PATHS=(
  "$APPS_SCAFFOLD/generate_tree.py"
  "$APPS_SCAFFOLD/README.md"
  "$APPS_SCAFFOLD/package.json"
  "$APPS_SCAFFOLD/pyproject.toml"
  "$APPS_SCAFFOLD/requirements.txt"
  "$APPS_SCAFFOLD/scaffold.sh"
  "$APPS_SCAFFOLD/Makefile"
  "$APPS/README.md"
  "$APPS/docker-compose.yml"
  "$APPS/.env.example"
  "$APPS/Makefile"
  "$APPS/backend/package.json"
  "$APPS/backend/README.md"
  "$APPS/backend/tsconfig.json"
  "$APPS/frontend/package.json"
  "$APPS/frontend/README.md"
  "$APPS/frontend/next.config.mjs"
  "$APPS/frontend/tailwind.config.ts"
  "$APPS/services/pyproject.toml"
  "$APPS/services/README.md"
  "$APPS/services/requirements.txt"
  "$APPS/infrastructure/docker-compose.yml"
  "$APPS/infrastructure/README.md"
)

# ────────────────────────────────────────────────────────────────────────
mkdir -p "$LOCAL"
OK=0; SKIP=0; FAILED=(); OPT_MISSING=(); PROBE_HIT=()

_download_one() {
  local src="$1" dest="$2" http
  http=$(curl -sS -L --retry 2 --max-time 90 -w "%{http_code}" \
      -H "Cookie: ${COOKIE}" -H "User-Agent: ${UA}" \
      -H "Referer: https://claude.ai/chat/${CONV_ID}" \
      -H "Accept: */*" \
      -o "${dest}.tmp" \
      "${BASE_URL}?path=$(python3 -c 'import urllib.parse,sys;print(urllib.parse.quote(sys.argv[1]))' "$src")")
  if [[ "$http" == "200" && -s "${dest}.tmp" ]]; then
    mv "${dest}.tmp" "$dest"; return 0
  fi
  rm -f "${dest}.tmp"; return 1
}

_fetch() {
  local entry="$1" opt="$2"
  IFS='||' read -ra parts <<< "$entry"
  local rel="${parts[0]}" 
  local dest="${LOCAL}/${rel}"
  
  if [[ "${FORCE:-0}" != "1" && -s "$dest" ]]; then
    echo "SKIP  ${rel}"; SKIP=$((SKIP+1)); return
  fi
  mkdir -p "$(dirname "$dest")"
  for ((i=1; i<${#parts[@]}; i++)); do
    if _download_one "${parts[$i]}" "$dest"; then
      echo "OK    ${rel}   ← ${parts[$i]#/home/claude/}"; OK=$((OK+1)); return
    fi
  done
  if [[ "$opt" == "1" ]]; then
    echo "OPT   ${rel}   (aucun chemin)"; OPT_MISSING+=("$rel")
  else
    echo "FAIL  ${rel}   (aucun chemin)"; FAILED+=("$rel")
  fi
}

echo "── 1. Scaffold (générateur d'arborescence) ──"
for e in "${SCAFFOLD_FILES[@]}"; do _fetch "$e" 0; done

echo "── 2. Migrations UP ──"
for e in "${DB_UP[@]}"; do _fetch "$e" 0; done

echo "── 3. Migrations DOWN ──"
for e in "${DB_DOWN[@]}"; do _fetch "$e" 0; done

echo "── 4. Tests + scripts + seeds + README ──"
for e in "${DB_MISC[@]}"; do _fetch "$e" 0; done

echo "── 5. Documentation 01→09 ──"
for e in "${DB_DOCS[@]}"; do _fetch "$e" 0; done

echo "── 6. Diagrammes Mermaid ──"
for e in "${DB_DIAGRAMS[@]}"; do _fetch "$e" 0; done

echo "── 7. Fichiers optionnels ──"
for e in "${OPTIONAL_FILES[@]}"; do _fetch "$e" 1; done

if [[ "${PROBE:-0}" == "1" ]]; then
  echo "── 8. PROBE (scaffold + apps) ──"
  for src in "${PROBE_PATHS[@]}"; do
    rel="probe/${src#/home/claude/}"
    dest="${LOCAL}/${rel}"
    mkdir -p "$(dirname "$dest")"
    if _download_one "$src" "$dest"; then
      echo "PROBE+ $rel"; PROBE_HIT+=("$rel")
    fi
  done
fi

echo
echo "═══════════════════════════════════════════════════════════"
echo "  OK=$OK  SKIP=$SKIP  FAIL=${#FAILED[@]}  OPT_ABSENT=${#OPT_MISSING[@]}  PROBE_HIT=${#PROBE_HIT[@]}"
echo "═══════════════════════════════════════════════════════════"
[[ ${#FAILED[@]}    -gt 0 ]] && printf '  ✗ %s\n' "${FAILED[@]}"
[[ ${#OPT_MISSING[@]} -gt 0 ]] && printf '  · %s\n' "${OPT_MISSING[@]}"
[[ ${#PROBE_HIT[@]}   -gt 0 ]] && printf '  + %s\n' "${PROBE_HIT[@]}"
[[ ${#FAILED[@]} -gt 0 ]] && exit 1
exit 0