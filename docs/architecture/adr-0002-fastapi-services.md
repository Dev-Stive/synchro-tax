> Rôle : ADR services FastAPI : justifier chaque service (frontière, contrat, sécurité).

# Adr 0002 Fastapi Services

# Rôle des 4 services FastAPI du GUC

Chaque service a une **frontière métier justifiée** (ADR 0002). Ce sont des **services purs, sans état, sans accès direct à la base** — NestJS reste l'unique écrivain.

---

## 1. `tax-engine` — Moteur de calcul fiscal

| Aspect                   | Détail                                                                                                                                                                                                                                                                                                                               |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Rôle**                 | Évaluer les **formules fiscales structurées** stockées dans `tax_rules.formula` (JSON) sur des entrées fournies par NestJS, et retourner le montant calculé + l'explication pas à pas + la version de règle utilisée.                                                                                                                |
| **Ce qu'il fait**        | • Parse une formule JSON (opérations, taux, seuils, conditions)<br>• Applique la formule aux entrées<br>• Génère une explication lisible (étape par étape) pour l'audit<br>• Valide une règle contre ses `tax_rule_test_cases`<br>• Retourne `result_amount`, `explanation`, `rule_version`                                          |
| **Ce qu'il ne fait pas** | • Aucune lecture/écriture DB<br>• Aucune décision sur "officiel ou non" (`is_official` est fixé par NestJS après validation)<br>• Aucune persistance : NestJS écrit `tax_calculations` avec le résultat reçu                                                                                                                         |
| **Pourquoi séparé**      | • **Reproductibilité** : même règle + mêmes entrées = même résultat (testable isolément)<br>• **Pure function** : peut tourner sans DB, dans un sandbox<br>• **Testabilité** : on teste les formules contre les `tax_rule_test_cases` sans DB<br>• **Sécurité** : isole l'exécution de formules JSON (pas de risque d'injection SQL) |
| **Routes**               | `POST /v1/calculate`, `POST /v1/run-test-cases`, `GET /health`                                                                                                                                                                                                                                                                       |
| **Appelé par**           | `apps/api/src/features/tax/use-cases/calculate.use-case.ts` et `publish-rule-set.use-case.ts`                                                                                                                                                                                                                                        |

**Entrée typique** :

```json
{
  "rule": { "formula": { "type": "percent_of_base", "rate": "0.1925" } },
  "inputs": { "base_amount": "32100000", "period": "2025-02" },
  "rule_version": 3
}
```

**Sortie typique** :

```json
{
  "result_amount": "6179250",
  "explanation": [
    { "step": "base_amount", "value": "32100000" },
    { "step": "apply_rate(0.1925)", "value": "6179250" }
  ],
  "rule_version": 3
}
```

---

## 2. `document-intelligence` — Lecture de documents et d'imports

| Aspect                   | Détail                                                                                                                                                                                                                                                                                                                                              |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Rôle**                 | **Extraire** des données depuis des fichiers (PDF, images, CSV, XLSX) : OCR de justificatifs, parsing de relevés bancaires, propositions de lignes normalisées avec empreinte de dédoublonnage.                                                                                                                                                     |
| **Ce qu'il fait**        | • **OCR** de reçus/factures scannés (justificatifs)<br>• **Parse** de relevés CSV/XLSX/PDF (dépenses, recettes)<br>• Détecte le **format** (colonnes, devise, date)<br>• Propose des **lignes normalisées** (`date`, `montant`, `libellé`, `sens`)<br>• Calcule une **empreinte** pour le dédoublonnage<br>• Retourne les **propositions** à NestJS |
| **Ce qu'il ne fait pas** | • Aucune écriture en base<br>• N'accepte pas de créer les `account_transactions` : c'est NestJS qui persiste dans `import_batches` + `import_rows` après validation utilisateur<br>• Aucune décision de mapping comptable (catégorie, tiers)                                                                                                        |
| **Pourquoi séparé**      | • **Dépendances lourdes** : Tesseract, pdfplumber, openpyxl, pandas → pénalisant pour NestJS<br>• **Traitement asynchrone** : les OCR peuvent prendre plusieurs secondes<br>• **Scalabilité** : workers GPU potentiels indépendants<br>• **Isolation mémoire** : éviter qu'un PDF malformé ne crashe l'API                                          |
| **Routes**               | `POST /v1/parse-statement`, `POST /v1/extract-receipt`, `GET /health`                                                                                                                                                                                                                                                                               |
| **Appelé par**           | `apps/api/src/features/treasury/use-cases/import-statement.use-case.ts` et `features/documents/use-cases/upload-document.use-case.ts`                                                                                                                                                                                                               |

**Entrée typique** : fichier uploadé + `{ kind: 'bank_statement', currency: 'XAF' }`

**Sortie typique** :

```json
{
  "detected_format": "csv",
  "columns": ["date", "libelle", "debit", "credit"],
  "proposals": [
    {
      "date": "2025-01-12",
      "label": "SARL PHARMACIE",
      "amount": "25000",
      "direction": "in",
      "fingerprint": "sha256:..."
    },
    {
      "date": "2025-01-15",
      "label": "MTN MOMO",
      "amount": "15000",
      "direction": "out",
      "fingerprint": "sha256:..."
    }
  ],
  "warnings": ["Ambiguïté de date sur 2 lignes"]
}
```

---

## 3. `reconciliation` — Rapprochement et détection de doublons

| Aspect                   | Détail                                                                                                                                                                                                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Rôle**                 | **Proposer** le rapprochement entre `account_transactions` (mouvements bancaires importés) et `accounting_entries` (écritures comptables), + **détecter les doublons** avec un score explicable.                                                                                      |
| **Ce qu'il fait**        | • Score de rapprochement par (montant, date ±tolérance, libellé, direction)<br>• Retourne une liste ordonnée de **paires candidates** avec score<br>• Détection de doublons dans `accounting_entries` (même montant + date + tiers)<br>• Explique le score (raisons de la similarité) |
| **Ce qu'il ne fait pas** | • **Lecture seule** : aucune écriture DB, même pas une mise à jour de `match_status`<br>• Le client NestJS applique la décision (l'utilisateur valide le rapprochement)<br>• Aucun accès direct aux tables — reçoit les données en entrée via API                                     |
| **Pourquoi séparé**      | • **Algorithme non trivial** : fuzzy matching, similarité de texte (Levenshtein), scoring → itérable sans toucher à NestJS<br>• **Testable** : on peut rejouer les matchs contre un corpus connu<br>• **Lecture seule** : garantit qu'il ne peut jamais corrompre la base             |
| **Routes**               | `POST /v1/match`, `POST /v1/duplicates`, `GET /health`                                                                                                                                                                                                                                |
| **Appelé par**           | `apps/api/src/features/treasury/use-cases/match-transactions.use-case.ts` et `features/accounting/use-cases/detect-duplicates.use-case.ts`                                                                                                                                            |

**Entrée typique** :

```json
{
  "transactions": [{ "id": "t1", "amount": "25000", "date": "2025-01-12", "label": "PHARMACIE" }],
  "entries": [{ "id": "e1", "amount": "25000", "date": "2025-01-12", "label": "SARL PHARMACIE" }],
  "tolerance": { "amount_percent": 1, "days": 2 }
}
```

**Sortie typique** :

```json
{
  "matches": [
    {
      "transaction_id": "t1",
      "entry_id": "e1",
      "score": 0.94,
      "reasons": ["exact_amount", "same_day", "label_similar_0.87"]
    }
  ],
  "duplicates": [
    {
      "entry_a": "e1",
      "entry_b": "e9",
      "score": 0.98,
      "reasons": ["exact_amount", "same_day", "same_party"]
    }
  ]
}
```

---

## 4. `pdf-renderer` — Génération de documents PDF

| Aspect                   | Détail                                                                                                                                                                                                                                                               |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Rôle**                 | Produire des **PDF prêts à intégrer** : factures, devis, avoirs, reçus, récapitulatifs de déclaration, **multilingues** (fr, en, es, pt, ar avec support RTL).                                                                                                       |
| **Ce qu'il fait**        | • Rend un **template HTML/LaTeX** avec les données fournies<br>• Génère un **PDF binaire** (WeasyPrint ou Puppeteer)<br>• Supporte **5 langues** + RTL arabe<br>• Signe éventuellement (QR code, hash, mention)<br>• Retourne le fichier binaire ou un stream        |
| **Ce qu'il ne fait pas** | • Aucune écriture DB<br>• NestJS stocke le PDF dans Supabase Storage (bucket privé) et crée une ligne `documents`<br>• Aucun numéro de facture attribué ici — c'est déjà dans l'entrée                                                                               |
| **Pourquoi séparé**      | • **Dépendances lourdes** : Chromium, polices (Noto Arabic, etc.), WeasyPrint<br>• **CPU/mémoire importante** : rendu parallèle maîtrisé<br>• **Versionnement** des templates sans toucher NestJS<br>• **Testable** : on peut vérifier le texte extrait du PDF rendu |
| **Routes**               | `POST /v1/render/invoice`, `POST /v1/render/receipt`, `GET /health`                                                                                                                                                                                                  |
| **Appelé par**           | `apps/api/src/features/invoicing/use-cases/issue-invoice.use-case.ts`, `features/payments/use-cases/issue-receipt.use-case.ts`, `features/declarations/use-cases/prepare-declaration.use-case.ts`                                                                    |

**Entrée typique** :

```json
{
  "locale": "fr",
  "template": "invoice-v3",
  "invoice": { "number": "FAC-2025-0042", "date": "2025-02-14", "total": "6179250",
               "currency": "XAF", "party": { "name": "SARL PHARMACIE", "ni"u": "M0518..." },
               "lines": [...] }
}
```

**Sortie typique** : `Content-Type: application/pdf`, corps binaire + header `X-SHA256`.

---

## 5. Règles communes aux 4 services

| Règle                                                 | Pourquoi                                                                              |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------- |
| **Stateless**                                         | Aucune session persistée ; chaque requête est autonome                                |
| **Pas d'accès DB direct**                             | NestJS reste l'unique écrivain ; évite les courses et les incohérences de transaction |
| **HMAC signé entre services**                         | Le header `X-Signature` est vérifié à chaque appel (clé `SERVICE_HMAC_SECRET`)        |
| **Correlation-ID propagé**                            | Traçabilité bout-en-bout dans `integration_exchanges` (via NestJS)                    |
| **Contrat OpenAPI partagé**                           | Alignés sur `packages/contracts`                                                      |
| **Logs sans PII ni secret**                           | Conformité RGPD + audit                                                               |
| **Refus de démarrer** si `SERVICE_HMAC_SECRET` absent | Sécurité par défaut                                                                   |
| **Docker non-root**                                   | Défense en profondeur                                                                 |

---

## 6. Ce qu'il ne faut **pas** mettre dans FastAPI

| Cas                             | Où le mettre                            |
| ------------------------------- | --------------------------------------- |
| Lecture/écriture métier (CRUD)  | **NestJS**                              |
| Autorisation, RBAC              | **NestJS** (guards)                     |
| Transactions multi-tables       | **NestJS** (une transaction PostgreSQL) |
| Webhooks entrants               | **NestJS** (contrôleurs dédiés)         |
| Calculs triviaux (< 50 ms)      | **NestJS** (pas d'appel réseau)         |
| Intégration prestataire directe | **NestJS** (`integration-adapter.ts`)   |
| Appels DGI, MTN, Orange         | **NestJS** (adaptateurs existants)      |

Ajouter un service FastAPI doit être justifié par un ADR (`docs/architecture/adr-000X-<nom-service>.md`).

---

## 7. Résumé exécutif

| Service                 | Verbe        | Justification                                                            |
| ----------------------- | ------------ | ------------------------------------------------------------------------ |
| `tax-engine`            | **calculer** | Pure function, formule versionnée, testable contre `tax_rule_test_cases` |
| `document-intelligence` | **extraire** | OCR + parsing lourd (Tesseract, pdfplumber), asynchrone                  |
| `reconciliation`        | **proposer** | Fuzzy matching + scoring, lecture seule, itérable                        |
| `pdf-renderer`          | **rendre**   | Chromium/WeasyPrint, polices multilingues, templates versionnés          |

Tous les autres besoins métier (comptabilité, factures, déclarations, paiements, organisations) restent **dans NestJS**.

> À compléter.
