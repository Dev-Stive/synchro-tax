#!/usr/bin/env python3
"""Génère le dictionnaire de données et les diagrammes ERD depuis le catalogue PostgreSQL.

Usage : DATABASE_URL=postgresql://... python3 generate_docs.py <dossier docs> <dossier diagrammes>
Le schéma doit être migré (migrations 0001 à 0022). Les fichiers produits ne se modifient pas à la main.
"""

import json
import os
import re
import subprocess
import sys
from collections import defaultdict

DOCS = sys.argv[1]
DIAGRAMS = sys.argv[2]
DSN = os.environ.get("DATABASE_URL_DIRECT") or os.environ["DATABASE_URL"]

DOMAINS = [
    (
        "identite",
        "Identité, sessions et canaux",
        [
            "users",
            "user_consents",
            "verification_challenges",
            "user_sessions",
            "devices",
            "mfa_factors",
            "mfa_recovery_codes",
            "ussd_sessions",
        ],
    ),
    (
        "reference",
        "Référentiels : pays, langues, devises, administrations, identifiants",
        [
            "countries",
            "locales",
            "currencies",
            "exchange_rates",
            "tax_authorities",
            "tax_centres",
            "identifier_schemes",
        ],
    ),
    (
        "organisations",
        "Organisations, rôles, accès et branding",
        [
            "organizations",
            "organization_verifications",
            "organization_identifiers",
            "fiscal_years",
            "roles",
            "permissions",
            "role_permissions",
            "organization_memberships",
            "access_grants",
            "platform_role_assignments",
            "invitations",
        ],
    ),
    (
        "comptabilite",
        "Comptabilité de trésorerie, tiers, catalogue et pièces",
        [
            "accounting_categories",
            "accounting_periods",
            "accounting_entries",
            "business_parties",
            "catalog_items",
            "documents",
            "document_links",
            "document_timestamps",
            "document_sequences",
        ],
    ),
    (
        "facturation",
        "Facturation, règlements, avances et avoirs",
        [
            "invoices",
            "invoice_lines",
            "invoice_payments",
            "invoice_deliveries",
            "customer_advances",
            "advance_applications",
            "credit_note_applications",
        ],
    ),
    (
        "fiscalite",
        "Référentiel fiscal, obligations et calculs",
        [
            "tax_regimes",
            "organization_regime_assignments",
            "tax_obligation_types",
            "tax_rule_sets",
            "tax_rules",
            "tax_rule_test_cases",
            "organization_obligations",
            "tax_calculations",
            "tax_calculation_entries",
        ],
    ),
    (
        "declarations",
        "Dossiers de déclaration",
        ["declaration_cases", "declaration_events", "declaration_review_flags"],
    ),
    (
        "paiements",
        "Paiements et reçus",
        ["payment_providers", "payment_attempts", "payment_events", "payment_receipts"],
    ),
    (
        "ledger",
        "Plan comptable et partie double",
        [
            "account_plans",
            "ledger_accounts",
            "accounting_category_accounts",
            "journals",
            "journal_entries",
            "journal_lines",
        ],
    ),
    (
        "tresorerie",
        "Trésorerie et imports",
        ["financial_accounts", "account_transactions", "import_batches", "import_rows"],
    ),
    ("paie", "Personnel et paie", ["employees", "payroll_runs", "payroll_lines"]),
    (
        "integrations",
        "Intégrations : annuaire, capacités, routage, échanges, add-ons",
        [
            "integration_providers",
            "integration_connections",
            "integration_capability_types",
            "integration_capabilities",
            "integration_routes",
            "integration_health",
            "integration_inbound_events",
            "integration_exchanges",
            "integration_plans",
            "integration_subscriptions",
        ],
    ),
    (
        "applications",
        "Plateforme d'applications (modèle Shopify)",
        [
            "api_scopes",
            "api_rate_limit_policies",
            "app_listings",
            "app_versions",
            "app_credentials",
            "app_installations",
            "app_installation_events",
            "app_access_tokens",
            "oauth_authorization_codes",
            "webhook_topics",
            "webhook_subscriptions",
            "webhook_deliveries",
            "metafield_definitions",
            "metafield_values",
            "extension_points",
            "app_extensions",
            "app_plans",
            "app_subscriptions",
        ],
    ),
    (
        "plateforme",
        "Audit, support, notifications, conformité et exploitation",
        [
            "audit_events",
            "support_tickets",
            "support_ticket_messages",
            "notifications",
            "notification_deliveries",
            "notification_preferences",
            "message_templates",
            "outbox_events",
            "api_idempotency_keys",
            "data_requests",
            "retention_policies",
            "state_transitions",
        ],
    ),
]

SECRET = {"password_hash", "code_hash", "token_hash", "secret_reference"}
PERSONAL = {
    "full_name",
    "email",
    "phone_e164",
    "phone",
    "ip_address",
    "user_agent",
    "legal_name",
    "trade_name",
    "address",
    "city",
    "niu",
    "invitee_email",
    "invitee_phone",
    "original_filename",
    "contact",
    "target",
}
FINANCIAL_HINT = re.compile(
    r"(amount|total|subtotal|unit_price|quantity|line_net|line_tax|discount|tax_rate)"
)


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
        timeout=120,
    ).stdout
    return json.loads(out)


def short_type(t):
    t = (
        t.replace("timestamp with time zone", "timestamptz")
        .replace("character varying", "varchar")
        .replace("character(", "char(")
    )
    t = t.replace("double precision", "float8")
    return t


def sensitivity(table, col, comment):
    if col in SECRET:
        return "Secret"
    if col in PERSONAL:
        return "Personnelle"
    if table == "audit_events" and col == "metadata":
        return "Minimisée"
    if FINANCIAL_HINT.search(col):
        return "Financière"
    return "Technique"


columns = query("""
SELECT c.relname AS tbl, a.attnum AS pos, a.attname AS col, format_type(a.atttypid, a.atttypmod) AS typ, a.attnotnull AS not_null,
       pg_get_expr(d.adbin, d.adrelid) AS dflt, col_description(c.oid, a.attnum) AS comment
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
LEFT JOIN pg_attrdef d ON d.adrelid = c.oid AND d.adnum = a.attnum
WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname <> 'schema_migrations'
ORDER BY c.relname, a.attnum""")
tables = query("""
SELECT c.relname AS tbl, obj_description(c.oid, 'pg_class') AS comment FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname <> 'schema_migrations' ORDER BY c.relname""")
constraints = query("""
SELECT c.conrelid::regclass::text AS tbl, c.conname AS name, c.contype AS kind, pg_get_constraintdef(c.oid) AS def,
       (SELECT array_agg(a.attname ORDER BY k.ord) FROM unnest(c.conkey) WITH ORDINALITY k(attnum, ord) JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum) AS cols,
       c.confrelid::regclass::text AS ref_tbl,
       (SELECT array_agg(a.attname ORDER BY k.ord) FROM unnest(c.confkey) WITH ORDINALITY k(attnum, ord) JOIN pg_attribute a ON a.attrelid = c.confrelid AND a.attnum = k.attnum) AS ref_cols,
       c.confdeltype AS del
FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace WHERE n.nspname = 'public' AND c.contype IN ('p','f','u','c','x') AND c.conrelid::regclass::text <> 'schema_migrations'
ORDER BY 1, 3, 2""")
indexes = query("""
SELECT tablename AS tbl, indexname AS name, indexdef AS def FROM pg_indexes WHERE schemaname = 'public' AND tablename <> 'schema_migrations'
AND indexname NOT IN (SELECT conname FROM pg_constraint WHERE contype IN ('p','u','x')) ORDER BY 1, 2""")
triggers = query("""
SELECT c.relname AS tbl, t.tgname AS name, pg_get_triggerdef(t.oid) AS def FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND NOT t.tgisinternal ORDER BY 1, 2""")
views = query("""
SELECT c.relname AS name, obj_description(c.oid, 'pg_class') AS comment FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind = 'v' ORDER BY 1""")

domain_of = {t: (slug, title) for slug, title, ts in DOMAINS for t in ts}
missing = [t["tbl"] for t in tables if t["tbl"] not in domain_of]
if missing:
    sys.exit(f"tables sans domaine : {missing}")

by_table_cols = defaultdict(list)
for c in columns:
    by_table_cols[c["tbl"]].append(c)
by_table_cons = defaultdict(list)
for c in constraints:
    by_table_cons[c["tbl"]].append(c)
by_table_idx = defaultdict(list)
for i in indexes:
    by_table_idx[i["tbl"]].append(i)
by_table_trg = defaultdict(list)
for t in triggers:
    by_table_trg[t["tbl"]].append(t)
table_comment = {t["tbl"]: t["comment"] for t in tables}

DEL = {
    "a": "NO ACTION",
    "r": "RESTRICT",
    "c": "CASCADE",
    "n": "SET NULL",
    "d": "SET DEFAULT",
}


def key_marks(tbl, col):
    marks = []
    for c in by_table_cons[tbl]:
        if col not in (c["cols"] or []):
            continue
        if c["kind"] == "p":
            marks.append("PK")
        elif c["kind"] == "f":
            idx = c["cols"].index(col)
            marks.append(f"FK → {c['ref_tbl']}.{c['ref_cols'][idx]}")
        elif c["kind"] == "u":
            marks.append(
                "UNIQUE"
                if len(c["cols"]) == 1
                else "UNIQUE(" + ", ".join(c["cols"]) + ")"
            )
    return "<br>".join(dict.fromkeys(marks))


def esc(text):
    return (text or "").replace("|", "\\|").replace("\n", " ")


lines = [
    "# Dictionnaire de données GUC",
    "",
    "Document généré depuis le catalogue PostgreSQL migré (migrations 0001 à 0022) par `database/scripts/generate_docs.py`. Ne pas modifier à la main : corriger la migration ou son commentaire puis régénérer.",
    "",
    f"Périmètre : {len(tables)} tables, {len(views)} vues. Sensibilité : Secret, Personnelle, Financière, Minimisée ou Technique (classement par nom de colonne, à relire avec le responsable des données, D-014).",
    "",
]
lines += ["## Sommaire", ""]
for slug, title, ts in DOMAINS:
    lines.append(f"- **{title}** : " + ", ".join(f"[{t}](#{t})" for t in ts))
lines.append("- **Vues** : " + ", ".join(f"[{v['name']}](#{v['name']})" for v in views))
lines.append("")

for slug, title, ts in DOMAINS:
    lines += [f"## {title}", ""]
    for t in ts:
        lines += [f"### {t}", "", esc(table_comment.get(t)) or "(sans commentaire)", ""]
        lines += [
            "| Colonne | Type | Null | Défaut | Clés | Sensibilité | Description |",
            "|---|---|---|---|---|---|---|",
        ]
        for c in by_table_cols[t]:
            dflt = esc(c["dflt"]) if c["dflt"] else ""
            lines.append(
                f"| `{c['col']}` | {esc(short_type(c['typ']))} | {'non' if c['not_null'] else 'oui'} | {('`' + dflt + '`') if dflt else ''} | {key_marks(t, c['col'])} | {sensitivity(t, c['col'], c['comment'])} | {esc(c['comment'])} |"
            )
        lines.append("")
        checks = [c for c in by_table_cons[t] if c["kind"] in ("c", "x")]
        uniques = [
            c for c in by_table_cons[t] if c["kind"] == "u" and len(c["cols"]) > 1
        ]
        fks = [c for c in by_table_cons[t] if c["kind"] == "f"]
        if fks:
            lines += ["**Clés étrangères**", ""]
            for c in fks:
                lines.append(
                    f"- `{c['name']}` : ({', '.join(c['cols'])}) → {c['ref_tbl']}({', '.join(c['ref_cols'])}), suppression : {DEL.get(c['del'], c['del'])}"
                )
            lines.append("")
        if uniques:
            lines += ["**Unicité composite**", ""]
            for c in uniques:
                lines.append(f"- `{c['name']}` : ({', '.join(c['cols'])})")
            lines.append("")
        if checks:
            lines += ["**Contraintes de validité**", ""]
            for c in checks:
                lines.append(f"- `{c['name']}` : `{esc(c['def'])}`")
            lines.append("")
        if by_table_idx[t]:
            lines += ["**Index**", ""]
            for i in by_table_idx[t]:
                lines.append(
                    f"- `{i['name']}` : `{esc(re.sub(r'^CREATE (UNIQUE )?INDEX [a-z_0-9]+ ON public\\.', r'\\1', i['def']))}`"
                )
            lines.append("")
        if by_table_trg[t]:
            lines += ["**Triggers**", ""]
            for g in by_table_trg[t]:
                m = re.search(
                    r"(BEFORE|AFTER) ([A-Z ]+?) ON .*? EXECUTE FUNCTION (.*)", g["def"]
                )
                lines.append(
                    f"- `{g['name']}` : {m.group(1)} {m.group(2)} → `{m.group(3)}`"
                    if m
                    else f"- `{g['name']}`"
                )
            lines.append("")

lines += ["## Vues", ""]
for v in views:
    lines += [f"### {v['name']}", "", esc(v["comment"]), ""]
open(os.path.join(DOCS, "04-dictionnaire-donnees.md"), "w", encoding="utf-8").write(
    "\n".join(lines) + "\n"
)


def mermaid_type(t):
    t = short_type(t)
    base = re.sub(r"\(.*?\)", "", t).replace(" ", "_").replace("[]", "_array")
    return base


def entity_block(tbl):
    keys = set()
    for c in by_table_cons[tbl]:
        if c["kind"] in ("p", "f"):
            keys.update(c["cols"])
    rows = []
    for c in by_table_cols[tbl]:
        if c["col"] in keys:
            tag = (
                "PK"
                if any(
                    k["kind"] == "p" and c["col"] in k["cols"]
                    for k in by_table_cons[tbl]
                )
                else "FK"
            )
            rows.append(f"    {mermaid_type(c['typ'])} {c['col']} {tag}")
    return [f"  {tbl} {{"] + rows + ["  }"]


def relations(subset=None):
    seen = {}
    for tbl, cons in by_table_cons.items():
        for c in cons:
            if c["kind"] != "f":
                continue
            parent = c["ref_tbl"]
            if subset is not None and tbl not in subset:
                continue
            fk_cols = [x for x in c["cols"] if x != "organization_id"] or c["cols"]
            col_nullable = any(
                not next(cc for cc in by_table_cols[tbl] if cc["col"] == x)["not_null"]
                for x in fk_cols
            )
            key = (parent, tbl, ",".join(fk_cols))
            if key in seen:
                continue
            card = "|o--o{" if col_nullable else "||--o{"
            seen[key] = f'  {parent} {card} {tbl} : "{", ".join(fk_cols)}"'
    return list(seen.values())


os.makedirs(DIAGRAMS, exist_ok=True)
index = []
for slug, title, ts in DOMAINS:
    subset = set(ts)
    rels = relations(subset)
    involved = set(ts)
    for r in rels:
        parts = r.split()
        involved.add(parts[0])
        involved.add(parts[2])
    body = ["erDiagram"]
    for tbl in sorted(involved):
        body += entity_block(tbl)
    body += rels
    path = os.path.join(DIAGRAMS, f"erd_{slug}.mmd")
    open(path, "w", encoding="utf-8").write("\n".join(body) + "\n")
    index.append((slug, title, "\n".join(body)))

full = ["erDiagram"]
for tbl in sorted(table_comment):
    full += entity_block(tbl)
full += relations()
open(os.path.join(DIAGRAMS, "erd_complet.mmd"), "w", encoding="utf-8").write(
    "\n".join(full) + "\n"
)

doc = [
    "# Diagrammes entité-association GUC",
    "",
    "Générés depuis le catalogue PostgreSQL par `database/scripts/generate_docs.py`. Chaque diagramme montre les clés primaires et étrangères ; les colonnes complètes sont dans le dictionnaire de données. Les tables d'autres domaines apparaissent quand une clé étrangère les relie. Le diagramme complet est dans `database/diagrams/erd_complet.mmd`.",
    "",
    "Cardinalités : `||--o{` une ligne parente pour zéro ou plusieurs enfants (clé obligatoire) ; `|o--o{` clé facultative. Les clés étrangères composites `(id, organization_id)` sont affichées sur la colonne métier seule : elles garantissent en plus que parent et enfant appartiennent à la même organisation.",
    "",
]
for slug, title, text in index:
    doc += [f"## {title}", "", "```mermaid", text, "```", ""]
open(os.path.join(DOCS, "03-diagrammes-erd.md"), "w", encoding="utf-8").write(
    "\n".join(doc) + "\n"
)
print(
    f"{len(tables)} tables, {len(views)} vues, {len(constraints)} contraintes, {len(indexes)} index, {len(triggers)} triggers"
)
