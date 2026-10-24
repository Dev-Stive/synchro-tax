#!/usr/bin/env bash
# Vérifie chaque retour arrière : monte toutes les migrations en enregistrant l'empreinte du schéma
# après chacune, puis redescend une à une et exige de retrouver l'empreinte de l'étape précédente.
# L'empreinte couvre colonnes, contraintes, index, déclencheurs, fonctions, vues, politiques RLS et
# types. Elle ignore les commentaires, les droits et les données.
# Usage : DATABASE_URL=postgresql://... verify_rollbacks.sh  (base jetable, schéma public vide)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

: "${DATABASE_URL:?DATABASE_URL must target a disposable database}"
export PGOPTIONS="${PGOPTIONS:--c search_path=public,extensions}"
PSQL=(psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -X)

# ── Reset la base avant de commencer (verify exige un schéma vide) ──
"${PSQL[@]}" -c "DROP SCHEMA IF EXISTS public CASCADE; DROP SCHEMA IF EXISTS guc_migrations CASCADE; CREATE SCHEMA public;" 2>/dev/null || true

WORK="$(mktemp -d)"

fingerprint() {
  "${PSQL[@]}" -tA -c "
SELECT x FROM (
 SELECT 'col:'||c.relname||'.'||a.attname||':'||format_type(a.atttypid,a.atttypmod)||':'||a.attnotnull||':'||coalesce(pg_get_expr(d.adbin,d.adrelid),'') AS x
   FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid LEFT JOIN pg_attrdef d ON d.adrelid=c.oid AND d.adnum=a.attnum
   WHERE c.relnamespace='public'::regnamespace AND c.relkind='r' AND a.attnum>0 AND NOT a.attisdropped
 UNION ALL SELECT 'con:'||conrelid::regclass||':'||conname||':'||pg_get_constraintdef(oid) FROM pg_constraint WHERE connamespace='public'::regnamespace
 UNION ALL SELECT 'idx:'||indexdef FROM pg_indexes WHERE schemaname='public'
 UNION ALL SELECT 'trg:'||pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid WHERE c.relnamespace='public'::regnamespace AND NOT t.tgisinternal
 UNION ALL SELECT 'fn:'||proname||'('||pg_get_function_identity_arguments(oid)||'):'||md5(prosrc) FROM pg_proc WHERE pronamespace='public'::regnamespace
 UNION ALL SELECT 'view:'||viewname||':'||md5(definition) FROM pg_views WHERE schemaname='public'
 UNION ALL SELECT 'pol:'||tablename||':'||policyname||':'||coalesce(qual,'')||':'||coalesce(with_check,'') FROM pg_policies WHERE schemaname='public'
 UNION ALL SELECT 'rls:'||relname||':'||relrowsecurity FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r'
 UNION ALL SELECT 'type:'||typname FROM pg_type WHERE typnamespace='public'::regnamespace AND typtype='e' AND typname <> 'actor_type_unused'
) s ORDER BY x" > "$1"
}

mapfile -t UPS < <(ls "$ROOT"/migrations/[0-9]*.sql)
fingerprint "$WORK/fp_0.txt"
status=0
for i in "${!UPS[@]}"; do
  n=$((i + 1))
  "${PSQL[@]}" --single-transaction -f "${UPS[$i]}" >/dev/null 2>&1 || { echo "FAIL up $(basename "${UPS[$i]}")"; "${PSQL[@]}" --single-transaction -f "${UPS[$i]}"; exit 1; }
  fingerprint "$WORK/fp_$n.txt"
done
echo "up: ${#UPS[@]} migrations appliquées"
for ((n=${#UPS[@]}; n>=1; n--)); do
  base="$(basename "${UPS[$((n-1))]}" .sql)"
  "${PSQL[@]}" --single-transaction -f "$ROOT/migrations/down/$base.down.sql" >/dev/null 2>"$WORK/err.txt" || { echo "FAIL down $base"; cat "$WORK/err.txt"; exit 1; }
  fingerprint "$WORK/after.txt"
  if diff -q "$WORK/fp_$((n-1)).txt" "$WORK/after.txt" >/dev/null; then
    echo "PASS down $base"
  else
    echo "FAIL down $base : l'empreinte diffère de l'étape précédente"
    diff "$WORK/fp_$((n-1)).txt" "$WORK/after.txt" | head -12 || true
    status=1
  fi
done
rm -rf "$WORK"
exit $status
