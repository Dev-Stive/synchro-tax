# Journal des migrations

Toutes les migrations sont dans `migrations/`, leur retour arrière dans `migrations/down/`.
Chaque migration est appliquée dans sa propre transaction (`--single-transaction`).

| Version | Domaine                | Résumé                                                                                                                           |
| ------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| 0001    | foundation             | Extensions `btree_gist`, `pg_trgm` ; types énumérés ; machine à états générique ; journaux en ajout seul ; numérotation atomique |
| 0002    | identity               | Comptes, consentements, codes de vérification, sessions                                                                          |
| 0003    | organizations_access   | Organisations, vérifications, rôles, permissions, appartenances, habilitations, invitations                                      |
| 0004    | accounting             | Comptabilité de trésorerie : catégories, périodes, tiers, pièces, écritures immuables                                            |
| 0005    | tax_reference          | Référentiel fiscal versionné : régimes, jeux de règles validés à deux personnes                                                  |
| 0006    | invoicing              | Facturation : devis, factures, avoirs, lignes                                                                                    |
| 0007    | tax_declarations       | Obligations, calculs fiscaux, dossiers de déclaration, historique                                                                |
| 0008    | payments_links         | Intégrations, prestataires, tentatives idempotentes, reçus, rattachements                                                        |
| 0009    | platform               | Notifications, audit, support, file d'événements, échanges d'intégration                                                         |
| 0010    | guards_views           | Garde-fous d'intégrité, chaîne d'audit, vues d'affichage                                                                         |
| 0011    | rls                    | Sécurité au niveau des lignes                                                                                                    |
| 0012    | comments               | Commentaires de base                                                                                                             |
| 0013    | cemac_multicountry     | CEMAC : pays, langues, administrations, identifiants par pays, exercices, règles par pays                                        |
| 0014    | multicurrency          | Devises, taux de change historisés, montants de référence, prestataires par devise                                               |
| 0015    | integration_routing    | Annuaire d'intégrations avec preuves, capacités, routage, disjoncteur, événements entrants                                       |
| 0016    | declarations_advanced  | Déclarations rectificatives, alertes après correction, horodatage des preuves                                                    |
| 0017    | treasury_ledger        | Trésorerie, imports, plan comptable validé, partie double, balance                                                               |
| 0018    | commerce_payroll       | Catalogue, avances, avoirs, paie                                                                                                 |
| 0019    | channels_security      | Appareils, MFA, USSD, notifications, messages                                                                                    |
| 0020    | app_platform           | Plateforme d'applications (annuaire, OAuth, installations, webhooks, métachamps, extensions, abonnements)                        |
| 0021    | rls_supabase_hardening | Durcissement RLS pour Supabase                                                                                                   |
| 0022    | comments_complete      | COMMENT ON exhaustif sur tables, colonnes, vues, fonctions, déclencheurs, types, contraintes, index                              |

**Non testé** : migration 0020 (première suite `tests/11_app_platform.sql` fournie en ébauche).
