#!/usr/bin/env python3
"""Génère la migration de commentaires complète (COMMENT ON) depuis le catalogue PostgreSQL.

Usage :
  DATABASE_URL=... python3 generate_comments.py <fichier de sortie>   écrit la migration
  DATABASE_URL=... python3 generate_comments.py --check              échoue s'il reste un objet sans commentaire

Les textes viennent de descriptions.py et des commentaires déjà présents. Les objets qui
n'ont aucune description connue sont listés : il faut les ajouter à descriptions.py.
"""

import json
import os
import re
import subprocess
import sys

sys.path.insert(0, os.path.dirname(__file__))
import descriptions as D

DSN = os.environ["DATABASE_URL"]
CHECK = len(sys.argv) > 1 and sys.argv[1] == "--check"
OUT = None if CHECK else sys.argv[1]
# The regular mode writes a complete, reproducible migration. --check narrows these
# catalog queries to objects still missing comments in the live schema.
TABLE_MISSING = " AND obj_description(c.oid, 'pg_class') IS NULL" if CHECK else ""
COLUMN_MISSING = " AND col_description(c.oid, a.attnum) IS NULL" if CHECK else ""
FUNCTION_MISSING = " AND obj_description(p.oid, 'pg_proc') IS NULL" if CHECK else ""
TRIGGER_MISSING = " AND obj_description(t.oid, 'pg_trigger') IS NULL" if CHECK else ""
TYPE_MISSING = " AND obj_description(t.oid, 'pg_type') IS NULL" if CHECK else ""
CONSTRAINT_MISSING = (
    " AND obj_description(k.oid, 'pg_constraint') IS NULL" if CHECK else ""
)
INDEX_MISSING = " AND obj_description(c.oid, 'pg_class') IS NULL" if CHECK else ""


def query(sql):
    out = subprocess.run(
        [
            "psql",
            DSN,
            "-X",
            "-tA",
            "-v",
            "ON_ERROR_STOP=1",
            "-c",
            f"SELECT COALESCE(json_agg(t), '[]'::json) FROM ({sql}) t",
        ],
        check=True,
        capture_output=True,
        text=True,
    ).stdout
    return json.loads(out)


def q(text):
    tag = "c"
    while f"${tag}$" in text:
        tag += "c"
    return f"${tag}${text}${tag}$"


tables = query(f"""SELECT c.relname AS name, obj_description(c.oid, 'pg_class') AS current_comment FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind = 'r'{TABLE_MISSING} ORDER BY 1""")
views = query(f"""SELECT c.relname AS name, obj_description(c.oid, 'pg_class') AS current_comment FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind = 'v'{TABLE_MISSING} ORDER BY 1""")
columns = query(f"""SELECT c.relname AS tbl, a.attname AS col, format_type(a.atttypid, a.atttypmod) AS typ, t.typtype AS typtype, a.atttypid::regtype::text AS typname,
  col_description(c.oid, a.attnum) AS current_comment,
  (SELECT json_agg(e.enumlabel ORDER BY e.enumsortorder) FROM pg_enum e WHERE e.enumtypid = a.atttypid) AS enum_labels
  FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace JOIN pg_type t ON t.oid = a.atttypid
  WHERE n.nspname = 'public' AND c.relkind = 'r' AND a.attnum > 0 AND NOT a.attisdropped{COLUMN_MISSING} ORDER BY 1, a.attnum""")
fks = query("""SELECT k.conrelid::regclass::text AS tbl, k.confrelid::regclass::text AS ref_tbl,
  (SELECT array_agg(a.attname ORDER BY x.ord) FROM unnest(k.conkey) WITH ORDINALITY x(attnum, ord) JOIN pg_attribute a ON a.attrelid = k.conrelid AND a.attnum = x.attnum) AS cols,
  (SELECT array_agg(a.attname ORDER BY x.ord) FROM unnest(k.confkey) WITH ORDINALITY x(attnum, ord) JOIN pg_attribute a ON a.attrelid = k.confrelid AND a.attnum = x.attnum) AS ref_cols
  FROM pg_constraint k JOIN pg_namespace n ON n.oid = k.connamespace WHERE n.nspname = 'public' AND k.contype = 'f'""")
checks = query(
    """SELECT k.conrelid::regclass::text AS tbl, pg_get_constraintdef(k.oid) AS def FROM pg_constraint k JOIN pg_namespace n ON n.oid = k.connamespace WHERE n.nspname = 'public' AND k.contype = 'c'"""
)
functions = query(f"""SELECT p.proname AS name, pg_get_function_identity_arguments(p.oid) AS args, obj_description(p.oid, 'pg_proc') AS current_comment FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.prokind IN ('f','p'){FUNCTION_MISSING} ORDER BY 1""")
triggers = query(f"""SELECT c.relname AS tbl, t.tgname AS name, pg_get_triggerdef(t.oid) AS def, obj_description(t.oid, 'pg_trigger') AS current_comment FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND NOT t.tgisinternal{TRIGGER_MISSING} ORDER BY 1, 2""")
types = query(f"""SELECT t.typname AS name, (SELECT json_agg(e.enumlabel ORDER BY e.enumsortorder) FROM pg_enum e WHERE e.enumtypid = t.oid) AS labels FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
  WHERE n.nspname = 'public' AND t.typtype = 'e'{TYPE_MISSING} ORDER BY 1""")
constraints = query(f"""SELECT k.conrelid::regclass::text AS tbl, k.conname AS name, k.contype AS kind, pg_get_constraintdef(k.oid) AS def FROM pg_constraint k JOIN pg_namespace n ON n.oid = k.connamespace
  WHERE n.nspname = 'public' AND k.contype IN ('c','x','u','f'){CONSTRAINT_MISSING} ORDER BY 1, 2""")
indexes = query(f"""SELECT c.relname AS name, t.relname AS tbl, pg_get_indexdef(c.oid) AS def FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace JOIN pg_index i ON i.indexrelid = c.oid JOIN pg_class t ON t.oid = i.indrelid
  WHERE n.nspname = 'public' AND c.relkind = 'i'{INDEX_MISSING} AND NOT EXISTS (SELECT 1 FROM pg_constraint k WHERE k.conindid = c.oid) ORDER BY 1""")

fk_by_col = {}
for f in fks:
    for col, rc in zip(f["cols"], f["ref_cols"]):
        fk_by_col.setdefault((f["tbl"], col), (f["ref_tbl"], rc))
check_values = {}
for c in checks:
    m = re.search(r"\(?(\w+)\)?(?:::text)? = ANY \(\(?ARRAY\[(.*?)\]\)", c["def"])
    if m:
        vals = re.findall(r"'([^']+)'", m.group(2))
        check_values[(c["tbl"], m.group(1))] = vals

missing = []
out = []


def column_text(tbl, col, enum_labels):
    text = D.COLUMN_RULES_EXACT.get(col)
    if text is None:
        if (tbl, col) in fk_by_col:
            rt, rc = fk_by_col[(tbl, col)]
            text = f"Référence vers {rt}({rc})."
        elif col.endswith("_at"):
            text = f"Date et heure : {D.humanize(col[:-3])}."
        elif col.endswith("_by"):
            text = f"Utilisateur à l'origine de l'action « {D.humanize(col[:-3])} »."
        elif col.startswith("is_"):
            text = f"Indique si {D.humanize(col[3:])}."
        elif col.endswith("_url"):
            text = f"Adresse : {D.humanize(col[:-4])}."
        elif col.endswith("_hash"):
            text = f"Empreinte : {D.humanize(col[:-5])}. Secret."
        elif col.endswith("_count"):
            text = f"Nombre : {D.humanize(col[:-6])}."
        elif col.endswith("_total") or col.endswith("_amount"):
            text = f"Montant : {D.humanize(col)}."
        else:
            return None
    if enum_labels:
        text += " Valeurs : " + ", ".join(enum_labels) + "."
    elif (tbl, col) in check_values:
        text += " Valeurs : " + ", ".join(check_values[(tbl, col)]) + "."
    return text


for t in tables:
    txt = D.TABLES.get(t["name"]) or t["current_comment"]
    if not txt:
        missing.append(f"table {t['name']}")
        continue
    out.append(f"COMMENT ON TABLE {t['name']} IS {q(txt)};")
for v in views:
    txt = D.VIEWS.get(v["name"]) or v["current_comment"]
    if not txt:
        missing.append(f"vue {v['name']}")
        continue
    out.append(f"COMMENT ON VIEW {v['name']} IS {q(txt)};")
unresolved_cols = {}
for c in columns:
    txt = column_text(c["tbl"], c["col"], c["enum_labels"])
    if txt is None and not CHECK:
        txt = c["current_comment"]
    if txt is None:
        unresolved_cols.setdefault(c["col"], []).append(c["tbl"])
        continue
    out.append(f"COMMENT ON COLUMN {c['tbl']}.{c['col']} IS {q(txt)};")
for n, tabs in sorted(unresolved_cols.items()):
    missing.append(f"colonne {n} ({', '.join(sorted(set(tabs))[:3])})")
for f in functions:
    txt = D.FUNCTIONS.get(f["name"]) or f["current_comment"]
    if not txt:
        missing.append(f"fonction {f['name']}")
        continue
    out.append(f"COMMENT ON FUNCTION {f['name']}({f['args']}) IS {q(txt)};")
for t in types:
    labels = ", ".join(t["labels"] or [])
    out.append(
        f"COMMENT ON TYPE {t['name']} IS {q('Énumération ' + D.humanize(t['name']) + ' : ' + labels + '.')};"
    )
for g in triggers:
    m = re.search(
        r"(BEFORE|AFTER|INSTEAD OF) (.+?) ON \S+ (?:FROM \S+ )?(?:.*?)EXECUTE FUNCTION (\w+)\((.*)\)",
        g["def"],
    )
    if not m:
        missing.append(f"déclencheur {g['name']} (format)")
        continue
    timing, events, fn, args = m.groups()
    desc = D.FUNCTIONS.get(fn)
    if not desc and g["current_comment"]:
        out.append(
            f"COMMENT ON TRIGGER {g['name']} ON {g['tbl']} IS {q(g['current_comment'])};"
        )
        continue
    if not desc:
        missing.append(f"déclencheur {g['name']} (fonction {fn})")
        continue
    if fn == "enforce_state_transition":
        desc = (
            "Contrôle des transitions d'état de l'entité "
            + args.split(",")[0].strip("' ")
            + " selon state_transitions."
        )
    out.append(
        f"COMMENT ON TRIGGER {g['name']} ON {g['tbl']} IS {q(timing + ' ' + events.lower() + ' : ' + desc)};"
    )
KIND = {
    "c": "Règle de validité",
    "u": "Unicité",
    "f": "Clé étrangère",
    "x": "Exclusion (aucun chevauchement)",
}
for k in constraints:
    suffix = (
        k["name"][len(k["tbl"].split(".")[-1]) + 1 :]
        if k["name"].startswith(k["tbl"].split(".")[-1] + "_")
        else k["name"]
    )
    out.append(
        f"COMMENT ON CONSTRAINT {k['name']} ON {k['tbl']} IS {q(KIND[k['kind']] + ' « ' + D.humanize(suffix) + ' » : ' + k['def'])};"
    )
for i in indexes:
    rest = re.sub(
        r"^CREATE (UNIQUE )?INDEX \S+ ON (?:ONLY )?public\.\S+ ", "", i["def"]
    )
    uniq = "unique " if " UNIQUE " in i["def"][:20] else ""
    out.append(
        f"COMMENT ON INDEX {i['name']} IS {q('Index ' + uniq + 'de ' + i['tbl'] + ' ' + rest)};"
    )

if missing:
    print("Descriptions manquantes dans descriptions.py :")
    for m in missing:
        print("  -", m)
    sys.exit(1)
if CHECK:
    if out:
        print(f"{len(out)} objet(s) sans commentaire")
        sys.exit(1)
    print("Couverture complète : aucun objet sans commentaire")
    sys.exit(0)
header = [
    "-- =============================================================================",
    "-- Migration 0022 : commentaires complets des objets du schéma",
    "-- Prérequis : 0001 à 0021 (objets dont les commentaires sont décrits)",
    "-- Contenu :",
    "--   * commentaires des tables, colonnes, vues, fonctions, déclencheurs et types",
    "--   * commentaires des contraintes et index pour les outils d'administration et d'introspection",
    "-- Source : fichier généré par database/scripts/generate_comments.py à partir de descriptions.py.",
    "-- Cette migration ne modifie ni les données ni le comportement du schéma.",
    "-- =============================================================================",
    "SET LOCAL search_path = public, extensions;",
    "",
]
open(OUT, "w", encoding="utf-8").write("\n".join(header + out) + "\n")
print(f"{len(out)} commentaires écrits dans {OUT}")
