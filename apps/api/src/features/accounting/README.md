# Module `accounting` — plan de réécriture

Document vivant : cocher au fur et à mesure. Chaque case = un fichier
à **réécrire** (stub → implémentation complète) ou à **créer**.

**État actuel** : **37 fichiers présents** (stubs), **8 manquants** :

| #   | Fichier manquant                                                 | Vague |
| --- | ---------------------------------------------------------------- | ----- |
| 1   | `accounting-categories/accounting-categories.repository.spec.ts` | 2     |
| 2   | `accounting-entries/accounting-entries.repository.spec.ts`       | 2     |
| 3   | `accounting-periods/accounting-periods.repository.spec.ts`       | 2     |
| 4   | `business-parties/business-parties.repository.spec.ts`           | 2     |
| 5   | `catalog-items/catalog-items.repository.spec.ts`                 | 2     |
| 6   | `document-sequences/document-sequences.repository.spec.ts`       | 2     |
| 7   | `document-sequences/document-sequences.service.spec.ts`          | 4     |
| 8   | `README.md` (ce fichier)                                         | —     |

---

## ⚠️ Prérequis bloquants

- [ ] **`accounting.permissions.ts` — GARDÉ** (contrairement à `reference` /
      `access-control`) : la seed définit `accounting.*` × 5, `parties.*` × 2.
      Voir la JSDoc du fichier pour le mapping endpoint → permission.

- [ ] **`catalog-items` — dette technique documentée** : la seed ne définit
      PAS de `catalog.*`. Le module utilise `accounting.read` /
      `accounting.write` en attendant l'ajout d'un code dédié.

- [ ] **Pas de fichier `.tags.ts`** — les tags OpenAPI sont déclarés dans
      `apps/api/src/openapi.ts` (tableau `TAGS`), conformément au pattern
      `reference/*` / `access-control/*` récent.

---

## Dépendances cross-feature

| Dépendance            | Path                                             | Statut              | Raison                                                                                                              |
| --------------------- | ------------------------------------------------ | ------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `DatabaseModule`      | `database/database.module.ts`                    | ✅ `@Global()`      | `Pool` + `TenantContextRunner`                                                                                      |
| `CommonModule`        | `common/common.module.ts`                        | ✅ `@Global()`      | Filtre, guards, pipes                                                                                               |
| `ReferenceModule`     | `features/reference/reference.module.ts`         | ✅ **à importer**   | `ConvertAmountUseCase`, `CurrenciesRepository`, `ExchangeRatesRepository` (conversion FX des écritures)             |
| `OrganizationsModule` | `features/organizations/organizations.module.ts` | ✅ **à importer**   | `OrganizationsRepository` (base currency, fiscal_year), `OrganizationMembershipsRepository` (validation membership) |
| `AuthFeatureModule`   | `features/auth/auth.module.ts`                   | ❌ **PAS d'import** | Cycle évité par duplication locale de `UsersRepository` (voir JSDoc du module).                                     |

**Ce qui est exporté** (pour les features consommatrices) :

| Export                        | Consommateur                                | Usage                                                 |
| ----------------------------- | ------------------------------------------- | ----------------------------------------------------- |
| `AccountingEntriesRepository` | `InvoicingModule`, `PaymentsModule` (futur) | Lien écriture ↔ facture / paiement                    |
| `BusinessPartiesRepository`   | `InvoicingModule` (futur)                   | Résolution clients/fournisseurs                       |
| `CatalogItemsRepository`      | `InvoicingModule` (futur)                   | Lignes de facture                                     |
| `DocumentSequencesRepository` | `InvoicingModule`, `PaymentsModule` (futur) | Numérotation documents                                |
| `AccountingEntriesService`    | (futur) statistiques cross-feature          | Lookups DTO                                           |
| `RecordEntryUseCase`          | `InvoicingModule`, `PaymentsModule` (futur) | Enregistrement d'écriture depuis une facture/paiement |
| `ConvertAmountUseCase`        | (déjà exporté par `ReferenceModule`)        | —                                                     |

---

## Ordre de génération (6 vagues)

Règle : une vague ne démarre que quand les précédentes sont vertes
(`pnpm --filter api typecheck` + `pnpm --filter api test -- accounting`).

**Ordre imposé** : Use-cases **AVANT** les services. Raison : les
use-cases orchestrent les repos directement (convention du projet),
les services ne sont que des wrappers HTTP-facing. Un service peut
exposer un use-case, jamais l'inverse.

---

### Vague 1 — DTOs (Zod + OpenAPI)

Aucun test unitaire. Ordre alphabétique.

- [ ] `accounting-categories/accounting-categories.dto.ts`
- [ ] `accounting-entries/accounting-entries.dto.ts`
- [ ] `accounting-periods/accounting-periods.dto.ts`
- [ ] `business-parties/business-parties.dto.ts`
- [ ] `catalog-items/catalog-items.dto.ts`
- [ ] `document-sequences/document-sequences.dto.ts`

**Vérification** : `pnpm --filter api typecheck`.

---

### Vague 2 — Repositories + specs (**6 specs manquants à créer**)

Chaque repo + spec (mock `query`/`queryOne`/`execute`, pattern
`access-control` / `reference`).

- [ ] `accounting-categories/accounting-categories.repository.ts` + **`.spec.ts` (À CRÉER)**
  - `findById`, `list`, `findByCode`, `create`, `update`, `delete` (soft-disable via `is_active`)

- [ ] `accounting-entries/accounting-entries.repository.ts` + **`.spec.ts` (À CRÉER)**
  - `findById`, `list` (keyset `entry_date DESC, id DESC`), `create` (draft), `update` (draft only), `validate`, `correct`, `cancel`
  - **Contrainte** : `entry_number` généré via `next_sequence_value` (voir `document-sequences`)

- [ ] `accounting-periods/accounting-periods.repository.ts` + **`.spec.ts` (À CRÉER)**
  - `findById`, `list`, `findOverlapping` (EXCLUDE constraint), `create` (open), `close`
  - **Contrainte** : `EXCLUDE USING gist` (pas de chevauchement) → 23505 → 409

- [ ] `business-parties/business-parties.repository.ts` + **`.spec.ts` (À CRÉER)**
  - `findById`, `findByOrgAndUser`, `list` (keyset `created_at DESC, id DESC`), `create`, `createForUser` (via invitation), `update`, `archive`

- [ ] `catalog-items/catalog-items.repository.ts` + **`.spec.ts` (À CRÉER)**
  - `findById`, `list`, `create`, `update`, `softDisable` (`is_active = false`)

- [ ] `document-sequences/document-sequences.repository.ts` + **`.spec.ts` (À CRÉER)**
  - `nextValue(ctx, organizationId, key, year)` — incrément atomique (CTE + `ON CONFLICT DO UPDATE`)
  - `peek` (lecture seule, sans incrément)

**Vérification** : `pnpm --filter api test -- accounting`.

---

### Vague 3 — Use-cases + specs (7) — **AVANT les services**

- [ ] `use-cases/record-entry.use-case.ts` + `.spec.ts`
  - Vérifie user actif (`UsersRepository`)
  - Vérifie catégorie (`AccountingCategoriesRepository.findById`)
  - Convertit `amount` → `amount_base` (via `ConvertAmountUseCase` + `ExchangeRatesRepository`)
  - Génère `entry_number` (`DocumentSequencesRepository.nextValue`)
  - INSERT (`AccountingEntriesRepository.create`) — status `draft`

- [ ] `use-cases/validate-entry.use-case.ts` + `.spec.ts`
  - Vérifie `status = 'draft'` (sinon 409 `accounting_entries.not_draft`)
  - Vérifie la période comptable n'est pas fermée (`AccountingPeriodsRepository.findOverlapping`)
  - UPDATE status → `validated` + `validated_at` + `validated_by`
  - **Audit** `accounting.entry_validated` (best-effort)

- [ ] `use-cases/correct-entry.use-case.ts` + `.spec.ts`
  - Vérifie `status = 'validated'` (sinon 409)
  - Crée l'écriture corrective (`corrects_entry_id` + `correction_reason`)
  - UPDATE l'originale → `corrected`
  - **Audit** `accounting.entry_corrected` (best-effort)

- [ ] `use-cases/cancel-entry.use-case.ts` + `.spec.ts`
  - Vérifie `status` ∈ {`validated`, `corrected`} (sinon 409)
  - UPDATE status → `cancelled` + `cancelled_at` + `cancelled_by` + `cancellation_reason`
  - **Audit** `accounting.entry_cancelled` (best-effort)

- [ ] `use-cases/close-period.use-case.ts` + `.spec.ts`
  - Vérifie user (`UsersRepository.findById`)
  - Vérifie aucune écriture `draft` ne chevauche la période (sinon 409)
  - UPDATE period → `closed` + `closed_at` + `closed_by`
  - Cascade : clôt toutes les périodes de même `[from, to)` si `fiscal_year` couvre l'année complète
  - **Audit** `accounting.period_closed` (best-effort)

- [ ] `use-cases/dashboard-summary.use-case.ts` + `.spec.ts`
  - Agrégation sur `v_monthly_cashflow` + `v_trial_balance` (lecture seule)
  - Filtres : `periodFrom`, `periodTo`, `categoryIds` (optionnel)

- [ ] `use-cases/detect-duplicates.use-case.ts` + `.spec.ts`
  - Détecte les écritures potentiellement dupliquées (même `entry_date`, `amount`, `kind`, `party_id` à ±1 jour)
  - Utilise `v_accounting_entries_overview` ou un `SELECT` custom

**Vérification** : `pnpm --filter api test -- use-cases`.

---

### Vague 4 — Services + specs (6) — **APRÈS les use-cases**

Chaque service = wrapper HTTP-facing (mapping row → DTO, 404). **Aucune
logique métier** — l'orchestration vit dans les use-cases.

- [ ] `accounting-categories/accounting-categories.service.ts` + `.spec.ts`
  - `findById`, `list`, `create`, `update`, `delete`

- [ ] `accounting-entries/accounting-entries.service.ts` + `.spec.ts`
  - `findById`, `list` (lecture seule — les mutations passent par les use-cases)

- [ ] `accounting-periods/accounting-periods.service.ts` + `.spec.ts`
  - `findById`, `list` (lecture seule — open/close via `ClosePeriodUseCase` + endpoint dédié)

- [ ] `business-parties/business-parties.service.ts` + `.spec.ts`
  - `findById`, `findByOrgAndUser`, `list`, `create`, `update`, `archive`

- [ ] `catalog-items/catalog-items.service.ts` + `.spec.ts`
  - `findById`, `list`, `create`, `update`, `softDisable`

- [ ] `document-sequences/document-sequences.service.ts` + **`.spec.ts` (À CRÉER)**
  - `peek` uniquement (pas d'incrément en HTTP — l'incrément passe par les use-cases)
  - **Anti-régression** : le service n'expose PAS `nextValue`

**Vérification** : `pnpm --filter api test -- accounting`.

---

### Vague 5 — Controllers + specs (6)

Chaque controller + spec. `SessionGuard` + `OrganizationGuard` +
`PermissionsGuard` globaux. `@RequirePermission(...)` sur chaque route
selon le catalogue `ACCOUNTING_PERMISSIONS`.

**Ordre CRITIQUE** : routes statiques (ex. `/validate`, `/correct`,
`/cancel`, `/close`) **AVANT** `:id` dynamiques.

- [ ] `accounting-categories/accounting-categories.controller.ts` + `.spec.ts`
  - `GET /`, `GET /:id`, `POST /`, `PATCH /:id`, `DELETE /:id`
  - `@RequirePermission(ACCOUNTING_READ / ACCOUNTING_WRITE)`

- [ ] `accounting-entries/accounting-entries.controller.ts` + `.spec.ts`
  - `GET /`, `GET /:id` (lecture seule)
  - `POST /` → `RecordEntryUseCase` (`ACCOUNTING_WRITE`)
  - `POST /:id/validate` → `ValidateEntryUseCase` (`ACCOUNTING_VALIDATE`)
  - `POST /:id/correct` → `CorrectEntryUseCase` (`ACCOUNTING_CORRECT`)
  - `POST /:id/cancel` → `CancelEntryUseCase` (`ACCOUNTING_CORRECT`)
  - `GET /dashboard` → `DashboardSummaryUseCase` (`ACCOUNTING_READ`)
  - `GET /duplicates` → `DetectDuplicatesUseCase` (`ACCOUNTING_READ`)

- [ ] `accounting-periods/accounting-periods.controller.ts` + `.spec.ts`
  - `GET /`, `GET /:id` (`ACCOUNTING_READ`)
  - `POST /` (open, `ACCOUNTING_WRITE`)
  - `POST /:id/close` → `ClosePeriodUseCase` (`ACCOUNTING_CLOSE_PERIOD`)

- [ ] `business-parties/business-parties.controller.ts` + `.spec.ts`
  - `GET /`, `GET /:id`, `POST /`, `PATCH /:id`, `DELETE /:id` (archive)
  - `@RequirePermission(PARTIES_READ / PARTIES_WRITE)`

- [ ] `catalog-items/catalog-items.controller.ts` + `.spec.ts`
  - `GET /`, `GET /:id`, `POST /`, `PATCH /:id`, `DELETE /:id`
  - `@RequirePermission(ACCOUNTING_READ / ACCOUNTING_WRITE)` — dette documentée

- [ ] `document-sequences/document-sequences.controller.ts` + `.spec.ts`
  - `GET /` (peek uniquement — pas d'incrément HTTP)
  - `@RequirePermission(ACCOUNTING_READ)`

**Vérification** : `pnpm --filter api test -- controller`.

---

### Vague 6 — Module d'agrégation

- [ ] `accounting.module.ts` — régénéré complet

```typescript
@Module({
  imports: [
    DatabaseModule, // @Global
    CommonModule, // @Global
    ReferenceModule, // ConvertAmountUseCase + CurrenciesRepository
    OrganizationsModule, // OrganizationsRepository + OrganizationMembershipsRepository
  ],
  controllers: [
    AccountingCategoriesController,
    AccountingEntriesController,
    AccountingPeriodsController,
    BusinessPartiesController,
    DocumentSequencesController,
  ],
  providers: [
    // Repositories (6)
    AccountingCategoriesRepository,
    AccountingEntriesRepository,
    AccountingPeriodsRepository,
    BusinessPartiesRepository,
    CatalogItemsRepository,
    DocumentSequencesRepository,
    // Use-cases (7) — orchestrateur principal de la feature
    RecordEntryUseCase,
    ValidateEntryUseCase,
    CorrectEntryUseCase,
    CancelEntryUseCase,
    ClosePeriodUseCase,
    DashboardSummaryUseCase,
    DetectDuplicatesUseCase,
    // Services (6)
    AccountingCategoriesService,
    AccountingEntriesService,
    AccountingPeriodsService,
    BusinessPartiesService,
    CatalogItemsService,
    DocumentSequencesService,
    // Cross-feature repo (dupliqué pour éviter le cycle avec AuthFeatureModule)
    UsersRepository,
  ],
  exports: [
    // Consommés par invoicing, payments (futur)
    AccountingEntriesRepository,
    BusinessPartiesRepository,
    CatalogItemsRepository,
    DocumentSequencesRepository,
    AccountingEntriesService,
    RecordEntryUseCase,
  ],
})
export class AccountingModule {}
```
