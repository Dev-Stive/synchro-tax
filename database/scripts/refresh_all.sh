#!/usr/bin/env bash
# Régénère les ressources dérivées puis vérifie migrations, seeds et suites SQL.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
: "${DATABASE_URL:?DATABASE_URL must target a disposable local database}"
export DATABASE_URL

echo "──── 1/9 · Réinitialisation de la base jetable ────"
"$ROOT/scripts/reset_local.sh"

echo "──── 2/9 · Application des 22 migrations ────"
"$ROOT/scripts/db.sh" up

echo "──── 3/9 · Régénération et application des commentaires ────"
python3 "$ROOT/scripts/generate_comments.py" "$ROOT/migrations/0022_comments_complete.sql"
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 --single-transaction -f "$ROOT/migrations/0022_comments_complete.sql"
python3 "$ROOT/scripts/generate_comments.py" --check

echo "──── 4/9 · Régénération du dictionnaire et des diagrammes Mermaid ────"
python3 "$ROOT/scripts/generate_docs.py" "$ROOT/docs" "$ROOT/diagrams"

echo "──── 5/9 · Annotation des déclarations dans les migrations ────"
python3 "$ROOT/scripts/annotate_migrations.py"

echo "──── 6/9 · Régénération des retours arrière ────"
python3 "$ROOT/scripts/generate_down.py"

echo "──── 7/9 · Vérification des 22 retours arrière ────"
"$ROOT/scripts/verify_rollbacks.sh"

# verify_rollbacks laisse volontairement le schéma public vide après sa vérification.
echo "──── 8/9 · Restauration du schéma et chargement des référentiels ────"
"$ROOT/scripts/db.sh" up
"$ROOT/scripts/db.sh" seed

echo "──── 9/9 · Exécution des suites SQL ────"
"$ROOT/scripts/db.sh" test

echo
echo "════════════════════════════════════════════════════════"
echo "  Régénération terminée — ressources et suites vérifiées."
echo "════════════════════════════════════════════════════════"
