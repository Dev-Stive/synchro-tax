# Tests et vérifications de la base

## 1. Ce qui a été exécuté

La suite actuelle contient 11 fichiers SQL et 470 assertions recensées. Les résultats des changements récents doivent être confirmés sur une base vide ; le garde-fou de `db.sh test` refuse une base contenant déjà des utilisateurs.

Sur PostgreSQL 16.15, schéma neuf :

| Vérification                | Résultat                                                                                                                                                                      |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Migrations 0001 à 0022      | 22 appliquées, chacune dans sa transaction                                                                                                                                    |
| Suite d'intégrité           | 11 fichiers, 470 assertions ; résultat à confirmer après les corrections récentes                                                                                             |
| Concurrence                 | numérotation à 25 appels simultanés, deux confirmations simultanées sur une facture : réussis                                                                                 |
| Retours arrière             | `verify_rollbacks.sh` : les 22 retours arrière sont vérifiés un à un par empreinte du schéma (colonnes, contraintes, index, déclencheurs, fonctions, vues, politiques, types) |
| Couverture des commentaires | `generate_comments.py --check` : 0 objet sans commentaire (tables, colonnes, vues, fonctions, déclencheurs, types, contraintes, index)                                        |
| Documents générés           | 109 tables, 9 vues, 851 contraintes, 152 index, 106 déclencheurs ; 14 diagrammes par domaine et un diagramme complet                                                          |

## 2. Limites de vérification

- **Plateforme d'applications** (migration 0020 : installations, jetons, OAuth, webhooks, métachamps, extensions, abonnements) : couverte par `11_app_platform.sql` ; le résultat complet de cette suite reste à confirmer après les dernières corrections.
- Durcissement Supabase (migration 0021) : appliquée sur un PostgreSQL local avec des rôles `anon` et `authenticated` simulés ; non éprouvée sur un projet Supabase réel.
- Suppression d'une valeur d'énumération : impossible en PostgreSQL ; la valeur `app` de `actor_type` (0019) subsiste après un retour arrière.
- Autres versions de PostgreSQL, performance, charge, restauration de sauvegarde, rendu des diagrammes Mermaid par un moteur.

## 3. Suites

| Fichier                           | Assertions | Couvre                                                                                                                   |
| --------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------ |
| `01_identity_access.sql`          | 45         | Comptes, identifiants par pays, vérification, rôles, droits, dernier propriétaire                                        |
| `02_accounting.sql`               | 35         | Écritures, immuabilité, corrections, périodes, pièces, numérotation                                                      |
| `03_invoicing.sql`                | 33         | Facturation, soldes dérivés, avoirs, règlements                                                                          |
| `04_tax_declarations.sql`         | 63         | Référentiel fiscal, calculs, cycle des déclarations, bac à sable, preuves                                                |
| `05_payments.sql`                 | 42         | Paiements, idempotence, callbacks, reçus, intégrations                                                                   |
| `06_platform_audit.sql`           | 33         | Audit chaîné, support, notifications, file d'événements                                                                  |
| `07_row_level_security.sql`       | 20         | Isolation par organisation sous le rôle applicatif                                                                       |
| `08_cemac_multicurrency.sql`      | 50         | CEMAC, taux de change, montants de référence, règlements en devise, prestataires par devise et pays                      |
| `09_integration_routing.sql`      | 36         | Annuaire d'intégrations avec preuves, routage, repli, disjoncteur, événements entrants                                   |
| `10_ledger_treasury_commerce.sql` | 89         | Plan comptable validé, partie double, trésorerie, imports, avances, avoirs, paie, alertes et déclarations rectificatives |
| `11_app_platform.sql`             | 24         | Catalogue d'applications, versions, OAuth/PKCE, installations, jetons, webhooks, métachamps et abonnements               |
| `concurrency.sh`                  | 2          | Numérotation et dépassement de total en parallèle                                                                        |

## 4. Lancer

```bash
export DATABASE_URL="postgresql://utilisateur:motdepasse@hote/base_vide"
database/scripts/db.sh up
database/scripts/db.sh seed
database/scripts/db.sh test
database/scripts/db.sh test-concurrency
database/scripts/verify_rollbacks.sh   # base jetable vide
python3 database/scripts/generate_comments.py --check
```

La suite refuse de s'exécuter si des comptes existent déjà (par exemple après `seed --dev`). `verify_rollbacks.sh` et `test-concurrency` exigent une base jetable.
