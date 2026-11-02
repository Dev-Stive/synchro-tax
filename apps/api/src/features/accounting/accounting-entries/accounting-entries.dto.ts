/**
 * Rôle : Schémas Zod (source de vérité runtime) + classes class-validator
 * (documentation OpenAPI uniquement) de la table `accounting_entries`
 * — recettes et dépenses d'une organisation (UC-03).
 *
 * ⚠️ **Table ORG-SCOPED** — chaque écriture appartient à UNE organisation.
 *    RLS `accounting_entries_org_isolation` (migration 0011). Un user ne
 *    voit que les écritures de ses orgs actives.
 *
 * ⚠️ **Workflow append-only après validation** :
 *      - `draft`      → mutable (PATCH possible, DELETE possible tant que
 *                       pas référencée)
 *      - `validated`  → **immuable** (toute modification passe par
 *                       `CorrectEntryUseCase` ou `CancelEntryUseCase`)
 *      - `corrected`  → **terminal** (l'écriture a été remplacée par une
 *                       corrective `corrects_entry_id`)
 *      - `cancelled`  → **terminal** (annulée avec motif, jamais supprimée)
 *    Le trigger `accounting_entries_transition` + `accounting_entry_guard`
 *    enforce les transitions autorisées (table `state_transitions`,
 *    entité `accounting_entry`).
 *
 * ⚠️ **Champs IMMUABLES après création** : `organizationId`, `entryNumber`,
 *    `kind`, `createdBy`. `kind` et `entryNumber` sont référencés par les
 *    seeds et l'API publique ; `createdBy` est un invariant de traçabilité.
 *
 * ⚠️ **Champs SERVEUR** (jamais fournis par le client) :
 *      - `entryNumber` — généré par `DocumentSequencesRepository.nextValue`
 *      - `amountBase` — calculé par `ConvertAmountUseCase` (devise org)
 *      - `exchangeRate` — idem
 *      - `exchangeRateId` — idem (FK vers `exchange_rates.id` si pertinent)
 *      - `status` — toujours `draft` à la création
 *      - `createdBy` / `createdAt` / `updatedAt` — serveur
 *      - `validatedAt` / `validatedBy` — via `ValidateEntryUseCase`
 *      - `cancelledAt` / `cancelledBy` / `cancellationReason` — via
 *        `CancelEntryUseCase`
 *      - `correctsEntryId` / `correctionReason` — via
 *        `CorrectEntryUseCase`
 *      - `rowVersion` — trigger `bump_row_version`
 *
 * ⚠️ **Montants numériques en STRING** — `amount`, `amount_base`,
 *    `exchange_rate` sont exposés en string (comme `exchange_rates.rate`
 *    dans le module reference). Cela évite toute perte de précision JSON
 *    (`numeric(18,2)` peut dépasser `Number.MAX_SAFE_INTEGER`).
 *
 * ⚠️ **`entry_date` en string `YYYY-MM-DD`** — type SQL `date`, pas
 *    `timestamptz`. Le repo fait `entry_date::text` pour éviter les
 *    conversions Date ↔ timezone.
 *
 * ⚠️ **Recherche `q`** — ILIKE sur `description` ET `entry_number`.
 *    Un `TRX-2026` dans `q` matche les écritures de l'année.
 *
 * Dépend de :
 *   - `zod` (validation runtime — source de vérité)
 *   - `@nestjs/swagger` (ApiProperty / ApiPropertyOptional — OpenAPI)
 *   - `class-validator` (validation déclarative OpenAPI uniquement)
 *   - `../accounting-categories/accounting-categories.dto.ts`
 *     (`ACCOUNTING_ENTRY_KINDS`, `AccountingEntryKind` — même enum PG)
 *
 * Ressources DB touchées : AUCUNE (ce fichier ne fait pas de SQL).
 *
 * Migrations d'origine :
 *   - `0003_organizations_access`
 *   - `0011_row_level_security`
 *   - `0003_organizations_access` (state_transitions)
 */

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { z } from 'zod';

import {
  ACCOUNTING_ENTRY_KINDS,
  type AccountingEntryKind,
} from '../accounting-categories/accounting-categories.dto';

// ══════════════════════════════════════════════════════════════════════════════
// CONSTANTES CANONIQUES
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Enum PostgreSQL `entry_status` — état du cycle de vie d'une écriture.
 *
 * Transitions autorisées (`state_transitions`, entité `accounting_entry`) :
 *   draft     → validated, cancelled
 *   validated → corrected, cancelled
 *   corrected → ∅ (terminal)
 *   cancelled → ∅ (terminal)
 */
export const ACCOUNTING_ENTRY_STATUSES = [
  'draft',
  'validated',
  'corrected',
  'cancelled',
] as const;
export type AccountingEntryStatus = (typeof ACCOUNTING_ENTRY_STATUSES)[number];

/**
 * Enum PostgreSQL `payment_method` — mode de paiement connu de
 * l'opération. Partagé avec `invoice_payments.method` et
 * `payment_attempts.method` (même type natif).
 */
export const PAYMENT_METHODS = [
  'cash',
  'bank_transfer',
  'mobile_money',
  'other',
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/**
 * Bornes applicatives de `description` — alignées sur
 * `accounting_entries_description_check` (1 ≤ btrim(description) ≤ 500).
 */
export const ACCOUNTING_ENTRY_DESCRIPTION_MIN = 1;
export const ACCOUNTING_ENTRY_DESCRIPTION_MAX = 500;

/**
 * Borne applicative de `correction_reason` — alignée sur
 * `accounting_entries_correction_reason`
 * (`corrects_entry_id IS NULL OR char_length(btrim(reason)) >= 3`).
 */
export const CORRECTION_REASON_MIN = 3;

/**
 * Borne applicative de `cancellation_reason` — la DB impose
 * `NOT NULL` quand `status = 'cancelled'` (via
 * `accounting_entries_cancelled_trace`) mais pas de minimum.
 * On impose 3 chars pour UX (cohérent avec correction).
 */
export const CANCELLATION_REASON_MIN = 3;

/**
 * Regex d'un montant NUMERIC(18,2) : 1 à 16 chiffres entiers, 0 à 2
 * décimales, strictement positif. Le signe est exclu — le sens
 * (recette/dépense) est porté par `kind`.
 */
export const AMOUNT_REGEX = /^\d{1,16}(\.\d{1,2})?$/;

/**
 * Regex d'un code devise ISO 4217 (3 lettres majuscules).
 */
export const CURRENCY_CODE_REGEX = /^[A-Z]{3}$/;

/**
 * Pagination keyset `(entry_date DESC, id DESC)`. `limit` borné pour
 * éviter les abus (plafond global du projet 200).
 */
const PAGINATION_SCHEMA = {
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().optional(),
};

// ══════════════════════════════════════════════════════════════════════════════
// SCHÉMAS ZOD — SOURCE DE VÉRITÉ RUNTIME
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Filtres + pagination de `GET /v1/accounting/entries`.
 *
 * Filtres :
 *   - `kind`           — income | expense
 *   - `status`         — draft | validated | corrected | cancelled
 *   - `categoryId`     — UUID catégorie
 *   - `partyId`        — UUID tiers
 *   - `entryDateFrom`  — date basse (inclusive)
 *   - `entryDateTo`    — date haute (inclusive)
 *   - `q`              — ILIKE sur description + entryNumber
 *   - `cursor` / `limit` — pagination keyset
 *     (tri `entryDate DESC, id DESC`)
 */
export const ListAccountingEntriesQuerySchema = z
  .object({
    limit: PAGINATION_SCHEMA.limit,
    cursor: PAGINATION_SCHEMA.cursor,
    kind: z.enum(ACCOUNTING_ENTRY_KINDS).optional(),
    status: z.enum(ACCOUNTING_ENTRY_STATUSES).optional(),
    categoryId: z.uuid().optional(),
    partyId: z.uuid().optional(),
    entryDateFrom: z.iso.date().optional(),
    entryDateTo: z.iso.date().optional(),
    q: z.string().trim().min(1).max(100).optional(),
  })
  .strict();

export type ListAccountingEntriesQuery = z.infer<
  typeof ListAccountingEntriesQuerySchema
>;

/**
 * Corps de `POST /v1/accounting/entries`.
 *
 * ⚠️ **`organizationId` ABSENT** — déduit de `ctx.organizationId`
 *    (`OrganizationGuard`).
 *
 * ⚠️ **`entryNumber`, `amountBase`, `exchangeRate`, `exchangeRateId`,
 *    `status`, `createdBy` ABSENTS** — calculés / renseignés côté
 *    serveur par `RecordEntryUseCase` (conversion FX +
 *    numérotation + statut initial).
 *
 * ⚠️ **`currency` optionnel** — si absent, le use-case utilise la
 *    devise de référence de l'organisation (`organizations.base_currency`)
 *    et `amountBase = amount`, `exchangeRate = 1`. Si fourni,
 *    conversion via `ConvertAmountUseCase` (fallback plateforme inclus).
 *
 * ⚠️ **`financialAccountId` optionnel** — compte de trésorerie
 *    rattaché (utile pour le rapprochement bancaire). Le use-case
 *    valide l'appartenance à l'org si fourni.
 */
export const CreateAccountingEntrySchema = z
  .object({
    kind: z.enum(ACCOUNTING_ENTRY_KINDS),
    entryDate: z.iso.date(),
    amount: z
      .number()
      .positive('Le montant doit être strictement positif')
      .describe('Montant à convertir'),
    currency: z
      .string()
      .regex(CURRENCY_CODE_REGEX, 'Code devise ISO 4217 (3 lettres) attendu')
      .optional(),
    categoryId: z.uuid(),
    description: z
      .string()
      .trim()
      .min(ACCOUNTING_ENTRY_DESCRIPTION_MIN)
      .max(ACCOUNTING_ENTRY_DESCRIPTION_MAX),
    paymentMethod: z.enum(PAYMENT_METHODS).nullable().optional(),
    partyId: z.uuid().nullable().optional(),
    financialAccountId: z.uuid().nullable().optional(),
  })
  .strict();

export type CreateAccountingEntryDto = z.infer<
  typeof CreateAccountingEntrySchema
>;

/**
 * Corps de `PATCH /v1/accounting/entries/:id` — **brouillon uniquement**.
 *
 * ⚠️ **`kind`, `entryNumber`, `organizationId`, `status` EXCLUS** —
 *    immuables. `kind` change la sémantique (income → expense n'a
 *    aucun sens). `entryNumber` est la référence stable publique.
 *    `status` change via les endpoints dédiés (`/validate`,
 *    `/correct`, `/cancel`).
 *
 * ⚠️ **Body vide accepté** — le repo retourne l'état courant sans
 *    UPDATE inutile (PATCH idempotent).
 *
 * ⚠️ **Recalcul FX** — si `amount` ou `currency` change, le use-case
 *    (Vague 3) recalcule `amountBase` et `exchangeRate` avant d'appeler
 *    le repo. Le client ne fournit JAMAIS ces valeurs.
 */
export const UpdateAccountingEntrySchema = z
  .object({
    entryDate: z.iso.date().optional(),
    amount: z
      .string()
      .regex(AMOUNT_REGEX, 'Montant décimal positif (18,2) attendu')
      .refine((v) => parseFloat(v) > 0, 'Le montant doit être > 0')
      .optional(),
    currency: z
      .string()
      .regex(CURRENCY_CODE_REGEX, 'Code devise ISO 4217 (3 lettres) attendu')
      .optional(),
    categoryId: z.uuid().optional(),
    description: z
      .string()
      .trim()
      .min(ACCOUNTING_ENTRY_DESCRIPTION_MIN)
      .max(ACCOUNTING_ENTRY_DESCRIPTION_MAX)
      .optional(),
    paymentMethod: z.enum(PAYMENT_METHODS).nullable().optional(),
    partyId: z.uuid().nullable().optional(),
    financialAccountId: z.uuid().nullable().optional(),
  })
  .strict();

export type UpdateAccountingEntryDto = z.infer<
  typeof UpdateAccountingEntrySchema
>;

/**
 * Corps de `POST /v1/accounting/entries/:id/validate`.
 *
 * **Vide** — la validation utilise `ctx.userId` comme `validatedBy`.
 * Le schéma existe uniquement pour la cohérence OpenAPI (pas de body).
 */
export const ValidateAccountingEntrySchema = z.object({}).strict();

/**
 * Corps de `POST /v1/accounting/entries/:id/correct`.
 *
 * Crée une **nouvelle** écriture corrective (`correctsEntryId` =
 * original, `correctionReason` = `reason`) avec les valeurs corrigées
 * fournies. L'original passe `status = 'corrected'`.
 *
 * ⚠️ **`reason` requis (≥ 3 chars)** — CHECK DB
 *    `accounting_entries_correction_reason`. Traçabilité obligatoire
 *    pour un audit comptable.
 *
 * ⚠️ **Champs corrigés** — mêmes champs que `CreateAccountingEntry`,
 *    plus `reason`. L'`entryNumber` de la corrective est généré par
 *    le use-case (`DocumentSequencesRepository.nextValue`).
 */
export const CorrectAccountingEntrySchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(
        CORRECTION_REASON_MIN,
        `Motif de correction trop court (min ${CORRECTION_REASON_MIN} caractères)`,
      )
      .max(500),
    entryDate: z.iso.date(),
    amount: z
      .number()
      .positive('Le montant doit être strictement positif')
      .describe('Montant à convertir'),
    currency: z
      .string()
      .regex(CURRENCY_CODE_REGEX, 'Code devise ISO 4217 (3 lettres) attendu')
      .optional(),
    categoryId: z.uuid(),
    description: z
      .string()
      .trim()
      .min(ACCOUNTING_ENTRY_DESCRIPTION_MIN)
      .max(ACCOUNTING_ENTRY_DESCRIPTION_MAX),
    paymentMethod: z.enum(PAYMENT_METHODS).nullable().optional(),
    partyId: z.uuid().nullable().optional(),
  })
  .strict();

export type CorrectAccountingEntryDto = z.infer<
  typeof CorrectAccountingEntrySchema
>;

/**
 * Corps de `POST /v1/accounting/entries/:id/cancel`.
 *
 * ⚠️ **`reason` requis (≥ 3 chars)** — CHECK DB
 *    `accounting_entries_cancelled_trace` (cancellation_reason NOT NULL
 *    quand `status = 'cancelled'`). Traçabilité obligatoire.
 */
export const CancelAccountingEntrySchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(
        CANCELLATION_REASON_MIN,
        `Motif d'annulation trop court (min ${CANCELLATION_REASON_MIN} caractères)`,
      )
      .max(500),
  })
  .strict();

export type CancelAccountingEntryDto = z.infer<
  typeof CancelAccountingEntrySchema
>;

// ══════════════════════════════════════════════════════════════════════════════
// CLASSES OPENAPI — RÉPONSES
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Réponse publique d'une écriture comptable — **complète** (tous
 * champs métier, y compris nullables pour l'historique).
 *
 * ⚠️ **Ordre d'affichage** — les champs sont regroupés par nature
 *    (identité → montants → workflow → FX → traçabilité) pour la
 *    lisibilité de la doc générée.
 */
export class AccountingEntryResponse {
  @ApiProperty({
    description: 'UUID de l’écriture.',
    format: 'uuid',
    example: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  })
  id!: string;

  @ApiProperty({
    description:
      'UUID de l’organisation propriétaire. Déduit de ' +
      '`ctx.organizationId` à la création, immuable.',
    format: 'uuid',
  })
  organizationId!: string;

  @ApiProperty({
    description:
      'Numéro lisible unique par organisation (ex. `TRX-2026-0042`). ' +
      'Généré par `DocumentSequencesRepository.nextValue`. ' +
      '**Immuable.**',
    maxLength: 40,
    example: 'TRX-2026-0042',
  })
  entryNumber!: string;

  @ApiProperty({
    description:
      'Nature : `income` (recette) ou `expense` (dépense). ' + '**Immuable.**',
    enum: ACCOUNTING_ENTRY_KINDS,
    example: 'expense',
  })
  kind!: AccountingEntryKind;

  @ApiProperty({
    description: 'Date de l’opération (YYYY-MM-DD).',
    format: 'date',
    example: '2026-01-15',
  })
  entryDate!: string;

  @ApiProperty({
    description:
      'Montant dans la devise de l’écriture (`currency`), ' +
      'NUMERIC(18,2). Sérieusement positif.',
    example: '150000.00',
  })
  amount!: string;

  @ApiProperty({
    description: 'Code devise ISO 4217 du montant.',
    pattern: '^[A-Z]{3}$',
    example: 'XAF',
  })
  currency!: string;

  @ApiProperty({
    description: 'UUID de la catégorie comptable (`kind` doit correspondre).',
    format: 'uuid',
  })
  categoryId!: string;

  @ApiProperty({
    description: 'Description libre (1–500 caractères).',
    minLength: 1,
    maxLength: 500,
    example: 'Achat fournitures bureau',
  })
  description!: string;

  @ApiPropertyOptional({
    description: 'Mode de paiement connu de l’opération.',
    enum: PAYMENT_METHODS,
    nullable: true,
    example: 'mobile_money',
  })
  paymentMethod!: PaymentMethod | null;

  @ApiPropertyOptional({
    description:
      'UUID du tiers (client ou fournisseur) concerné, si applicable.',
    format: 'uuid',
    nullable: true,
  })
  partyId!: string | null;

  @ApiProperty({
    description:
      'Statut dans le cycle de vie : `draft`, `validated`, ' +
      '`corrected` ou `cancelled`.',
    enum: ACCOUNTING_ENTRY_STATUSES,
    example: 'draft',
  })
  status!: AccountingEntryStatus;

  @ApiProperty({
    description: 'UUID de l’utilisateur créateur (immuable).',
    format: 'uuid',
  })
  createdBy!: string;

  @ApiProperty({
    description: 'Date et heure de création (UTC).',
    format: 'date-time',
  })
  createdAt!: string;

  @ApiProperty({
    description: 'Date et heure de la dernière modification (UTC).',
    format: 'date-time',
  })
  updatedAt!: string;

  @ApiPropertyOptional({
    description:
      'Date de validation. `null` tant que `status` n’est pas ' +
      '`validated` / `corrected` / `cancelled`.',
    format: 'date-time',
    nullable: true,
  })
  validatedAt!: string | null;

  @ApiPropertyOptional({
    description: 'UUID de l’utilisateur qui a validé.',
    format: 'uuid',
    nullable: true,
  })
  validatedBy!: string | null;

  @ApiPropertyOptional({
    description:
      'UUID de l’écriture corrigée par celle-ci. Renseigné ' +
      'uniquement pour les écritures correctives.',
    format: 'uuid',
    nullable: true,
  })
  correctsEntryId!: string | null;

  @ApiPropertyOptional({
    description:
      'Motif de la correction (≥ 3 caractères). Renseigné ' +
      'uniquement pour les écritures correctives.',
    nullable: true,
  })
  correctionReason!: string | null;

  @ApiPropertyOptional({
    description: 'Date d’annulation. `null` tant que `status ≠ cancelled`.',
    format: 'date-time',
    nullable: true,
  })
  cancelledAt!: string | null;

  @ApiPropertyOptional({
    description: 'UUID de l’utilisateur qui a annulé.',
    format: 'uuid',
    nullable: true,
  })
  cancelledBy!: string | null;

  @ApiPropertyOptional({
    description:
      'Motif de l’annulation (≥ 3 caractères). Renseigné ' +
      'uniquement pour les écritures annulées.',
    nullable: true,
  })
  cancellationReason!: string | null;

  @ApiProperty({
    description:
      'Taux de conversion appliqué de `currency` vers la devise de ' +
      'référence de l’organisation. `1` si `currency` == devise org.',
    example: '1.0000000000',
  })
  exchangeRate!: string;

  @ApiProperty({
    description:
      'Montant converti dans la devise de référence de l’organisation, ' +
      'NUMERIC(18,2). Positif.',
    example: '150000.00',
  })
  amountBase!: string;

  @ApiPropertyOptional({
    description:
      'UUID du taux de change utilisé (FK `exchange_rates.id`). ' +
      '`null` si conversion par défaut (devise = devise org).',
    format: 'uuid',
    nullable: true,
  })
  exchangeRateId!: string | null;

  @ApiPropertyOptional({
    description:
      'UUID du compte de trésorerie rattaché (pour le rapprochement).',
    format: 'uuid',
    nullable: true,
  })
  financialAccountId!: string | null;

  @ApiPropertyOptional({
    description: 'UUID de l’écriture de journal liée (partie double).',
    format: 'uuid',
    nullable: true,
  })
  journalEntryId!: string | null;

  @ApiProperty({
    description:
      'Version de la ligne, incrémentée à chaque modification ' +
      '(verrou optimiste — voir `bump_row_version`).',
    minimum: 1,
    example: 1,
  })
  rowVersion!: number;

  @ApiPropertyOptional({
    description:
      'Indicateur calculé par la vue `v_accounting_entries_overview` : ' +
      '**vrai** si l’écriture a AU MOINS UNE pièce justificative ' +
      'rattachée (`document_links` pointant sur cette écriture, dont ' +
      'le `documents.deleted_at IS NULL`). ' +
      '**Présent uniquement** dans les réponses de `GET /` (liste) et ' +
      '`GET /:id` (détail). Absent des réponses de mutation.',
    example: false,
  })
  hasDocument?: boolean;

  @ApiPropertyOptional({
    description:
      'Indicateur calculé par la vue : **vrai** si l’écriture est ' +
      '`validated` ET n’a **AUCUNE** pièce justificative rattachée. ' +
      'Pilote le badge « Receipt missing » de l’écran Transactions ' +
      '(cf. UC-03). Faux pour les brouillons et les écritures non ' +
      'validées (l’absence de justificatif n’est pas encore un ' +
      'manquement). **Présent uniquement** dans les réponses de ' +
      '`GET /` (liste) et `GET /:id` (détail). Absent des réponses de ' +
      'mutation.',
    example: false,
  })
  receiptMissing?: boolean;
}

/**
 * Réponse paginée de `GET /v1/accounting/entries`.
 */
export class ListAccountingEntriesResponseDto {
  @ApiProperty({
    description: 'Liste des écritures de la page courante.',
    type: [AccountingEntryResponse],
  })
  items!: AccountingEntryResponse[];

  @ApiPropertyOptional({
    description:
      'Curseur opaque base64url pour la page suivante. `null` si ' +
      'dernière page. Encodage interne : `{d: "YYYY-MM-DD", i: uuid}` ' +
      '(clé composite `entryDate` + `id`).',
    nullable: true,
    example: 'eyJkIjoiMjAyNi0wMS0xNSIsImkiOiIuLi4ifQ',
  })
  nextCursor!: string | null;
}

// ══════════════════════════════════════════════════════════════════════════════
// CLASSES OPENAPI — CORPS DE REQUÊTE
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Corps OpenAPI de `POST /v1/accounting/entries`.
 */
export class CreateAccountingEntryRequest {
  @ApiProperty({
    description: 'Nature : `income` (recette) ou `expense` (dépense).',
    enum: ACCOUNTING_ENTRY_KINDS,
    example: 'expense',
  })
  @IsIn(ACCOUNTING_ENTRY_KINDS)
  kind!: AccountingEntryKind;

  @ApiProperty({
    description: 'Date de l’opération (YYYY-MM-DD).',
    format: 'date',
    example: '2026-01-15',
  })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  entryDate!: string;

  @ApiProperty({
    description:
      'Montant positif (NUMERIC(18,2) — 16 chiffres entiers + 2 ' +
      'décimales max). Le signe est porté par `kind` (income/expense).',
    example: '150000.00',
  })
  @IsString()
  @Matches(AMOUNT_REGEX)
  amount!: string;

  @ApiPropertyOptional({
    description:
      'Code devise ISO 4217. Omis = devise de référence de ' +
      'l’organisation (`organizations.base_currency`).',
    pattern: '^[A-Z]{3}$',
    example: 'XAF',
  })
  @IsOptional()
  @IsString()
  @Matches(CURRENCY_CODE_REGEX)
  currency?: string;

  @ApiProperty({
    description:
      'UUID de la catégorie comptable (le `kind` doit correspondre).',
    format: 'uuid',
  })
  @IsUUID()
  categoryId!: string;

  @ApiProperty({
    description: 'Description libre (1–500 caractères).',
    minLength: 1,
    maxLength: 500,
    example: 'Achat fournitures bureau',
  })
  @IsString()
  @MinLength(ACCOUNTING_ENTRY_DESCRIPTION_MIN)
  @MaxLength(ACCOUNTING_ENTRY_DESCRIPTION_MAX)
  description!: string;

  @ApiPropertyOptional({
    description: 'Mode de paiement connu de l’opération.',
    enum: PAYMENT_METHODS,
    nullable: true,
  })
  @IsOptional()
  @IsIn(PAYMENT_METHODS)
  paymentMethod?: PaymentMethod | null;

  @ApiPropertyOptional({
    description:
      'UUID du tiers (client ou fournisseur), si applicable. ' +
      'Le use-case vérifie l’appartenance à l’organisation.',
    format: 'uuid',
    nullable: true,
  })
  @IsOptional()
  @IsUUID()
  partyId?: string | null;

  @ApiPropertyOptional({
    description:
      'UUID du compte de trésorerie rattaché (rapprochement ' +
      'bancaire). Le use-case vérifie l’appartenance si fourni.',
    format: 'uuid',
    nullable: true,
  })
  @IsOptional()
  @IsUUID()
  financialAccountId?: string | null;
}

/**
 * Corps OpenAPI de `PATCH /v1/accounting/entries/:id`.
 */
export class UpdateAccountingEntryRequest {
  @ApiPropertyOptional({
    description: 'Nouvelle date de l’opération (YYYY-MM-DD).',
    format: 'date',
  })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  entryDate?: string;

  @ApiPropertyOptional({
    description:
      'Nouveau montant (NUMERIC(18,2)). Le use-case recalcule ' +
      '`amountBase` et `exchangeRate` côté serveur.',
  })
  @IsOptional()
  @IsString()
  @Matches(AMOUNT_REGEX)
  amount?: string;

  @ApiPropertyOptional({
    description: 'Nouvelle devise ISO 4217.',
    pattern: '^[A-Z]{3}$',
  })
  @IsOptional()
  @IsString()
  @Matches(CURRENCY_CODE_REGEX)
  currency?: string;

  @ApiPropertyOptional({
    description: 'Nouvelle catégorie comptable.',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({
    description: 'Nouvelle description (1–500 caractères).',
    minLength: 1,
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MinLength(ACCOUNTING_ENTRY_DESCRIPTION_MIN)
  @MaxLength(ACCOUNTING_ENTRY_DESCRIPTION_MAX)
  description?: string;

  @ApiPropertyOptional({
    description: 'Nouveau mode de paiement. `null` pour retirer la valeur.',
    enum: PAYMENT_METHODS,
    nullable: true,
  })
  @IsOptional()
  @IsIn(PAYMENT_METHODS)
  paymentMethod?: PaymentMethod | null;

  @ApiPropertyOptional({
    description: 'Nouveau tiers. `null` pour retirer la valeur.',
    format: 'uuid',
    nullable: true,
  })
  @IsOptional()
  @IsUUID()
  partyId?: string | null;

  @ApiPropertyOptional({
    description: 'Nouveau compte de trésorerie. `null` pour retirer la valeur.',
    format: 'uuid',
    nullable: true,
  })
  @IsOptional()
  @IsUUID()
  financialAccountId?: string | null;
}

/**
 * Corps OpenAPI de `POST /v1/accounting/entries/:id/correct`.
 */
export class CorrectAccountingEntryRequest {
  @ApiProperty({
    description:
      'Motif de la correction (≥ 3 caractères, journalisé dans ' +
      '`correction_reason` et `audit_events.reason`).',
    minLength: CORRECTION_REASON_MIN,
    maxLength: 500,
    example: 'Erreur de saisie — montant inversé',
  })
  @IsString()
  @MinLength(CORRECTION_REASON_MIN)
  @MaxLength(500)
  reason!: string;

  @ApiProperty({
    description: 'Nouvelle date de l’opération (YYYY-MM-DD).',
    format: 'date',
  })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  entryDate!: string;

  @ApiProperty({
    description: 'Nouveau montant (NUMERIC(18,2)).',
    example: '150000.00',
  })
  @IsString()
  @Matches(AMOUNT_REGEX)
  amount!: string;

  @ApiPropertyOptional({
    description:
      'Nouvelle devise. Omis = devise de référence de l’organisation.',
    pattern: '^[A-Z]{3}$',
  })
  @IsOptional()
  @IsString()
  @Matches(CURRENCY_CODE_REGEX)
  currency?: string;

  @ApiProperty({
    description: 'Nouvelle catégorie comptable.',
    format: 'uuid',
  })
  @IsUUID()
  categoryId!: string;

  @ApiProperty({
    description: 'Nouvelle description (1–500 caractères).',
    minLength: 1,
    maxLength: 500,
  })
  @IsString()
  @MinLength(ACCOUNTING_ENTRY_DESCRIPTION_MIN)
  @MaxLength(ACCOUNTING_ENTRY_DESCRIPTION_MAX)
  description!: string;

  @ApiPropertyOptional({
    description: 'Nouveau mode de paiement.',
    enum: PAYMENT_METHODS,
    nullable: true,
  })
  @IsOptional()
  @IsIn(PAYMENT_METHODS)
  paymentMethod?: PaymentMethod | null;

  @ApiPropertyOptional({
    description: 'Nouveau tiers.',
    format: 'uuid',
    nullable: true,
  })
  @IsOptional()
  @IsUUID()
  partyId?: string | null;
}

/**
 * Corps OpenAPI de `POST /v1/accounting/entries/:id/cancel`.
 */
export class CancelAccountingEntryRequest {
  @ApiProperty({
    description:
      'Motif de l’annulation (≥ 3 caractères, journalisé dans ' +
      '`cancellation_reason` et `audit_events.reason`).',
    minLength: CANCELLATION_REASON_MIN,
    maxLength: 500,
    example: 'Doublon détecté — écriture annulée',
  })
  @IsString()
  @MinLength(CANCELLATION_REASON_MIN)
  @MaxLength(500)
  reason!: string;
}

/**
 * Filtres OpenAPI de `GET /v1/accounting/entries`.
 */
export class ListAccountingEntriesQueryDto {
  @ApiPropertyOptional({
    description: 'Nombre maximum de résultats par page (1–200).',
    minimum: 1,
    maximum: 200,
    default: 50,
    example: 50,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;

  @ApiPropertyOptional({
    description:
      'Curseur opaque base64url de la page précédente. Absent pour la ' +
      'première page.',
  })
  @IsOptional()
  @IsString()
  cursor?: string;

  @ApiPropertyOptional({
    description: 'Filtrer par nature.',
    enum: ACCOUNTING_ENTRY_KINDS,
  })
  @IsOptional()
  @IsIn(ACCOUNTING_ENTRY_KINDS)
  kind?: AccountingEntryKind;

  @ApiPropertyOptional({
    description: 'Filtrer par statut.',
    enum: ACCOUNTING_ENTRY_STATUSES,
  })
  @IsOptional()
  @IsIn(ACCOUNTING_ENTRY_STATUSES)
  status?: AccountingEntryStatus;

  @ApiPropertyOptional({
    description: 'Filtrer par catégorie comptable.',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({
    description: 'Filtrer par tiers.',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  partyId?: string;

  @ApiPropertyOptional({
    description: 'Date basse (inclusive) — YYYY-MM-DD.',
    format: 'date',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  entryDateFrom?: string;

  @ApiPropertyOptional({
    description: 'Date haute (inclusive) — YYYY-MM-DD.',
    format: 'date',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  entryDateTo?: string;

  @ApiPropertyOptional({
    description:
      'Recherche ILIKE sur `description` et `entryNumber`. ' +
      '1–100 caractères.',
    minLength: 1,
    maxLength: 100,
    example: 'fourniture',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
}
