/**
 * Rôle : Schémas Zod (source de vérité runtime) + classes class-validator
 * (documentation OpenAPI uniquement) de la table `accounting_periods`
 * — périodes comptables (mensuelles, trimestrielles, annuelles).
 *
 * ⚠️ **Table ORG-SCOPED** — chaque période appartient à UNE organisation.
 *    RLS `accounting_periods_org_isolation` (migration 0011). Un user ne
 *    voit que les périodes de ses orgs actives.
 *
 * ⚠️ **`period` est un `daterange` PostgreSQL** — pas un `date`. La
 *    représentation SQL est `[lower, upper)` : borne basse **inclusive**,
 *    borne haute **EXCLUSIVE** (standard PostgreSQL, cf. dictionnaire
 *    « début inclus et fin exclue »).
 *
 *    ⚠️ **Le DTO expose des bornes INCLUSIVES** pour l'UX :
 *      - `periodFrom` — INCLUSIVE, = `lower(period)::text`
 *      - `periodTo`   — INCLUSIVE, = `(upper(period) - 1 jour)::date::text`
 *    Le repo fait la conversion dans les deux sens. Le client pense
 *    « du 1er au 31 janvier » et reçoit « du 1er au 31 janvier ».
 *
 * ⚠️ **`EXCLUDE USING gist (organization_id WITH =, period WITH &&)`** —
 *    contrainte `accounting_periods_no_overlap`. Deux périodes d'une
 *    même org ne peuvent PAS se chevaucher. Une tentative de création
 *    chevauchante échoue en SQLSTATE **23P01** (`exclusion_violation`)
 *    → **409 Conflict** via le filtre global.
 *
 * ⚠️ **Workflow append-only unidirectionnel** :
 *      - `open`   → mutable via `close()` (seule transition)
 *      - `closed` → **terminal** (aucune réouverture possible —
 *                   cf. `state_transitions`, entité `accounting_period`)
 *    Le trigger `accounting_periods_transition` (via
 *    `enforce_state_transition`) rejette toute autre transition avec
 *    SQLSTATE 23514 → 409.
 *
 * ⚠️ **Pas de `created_at`** — la table n'a PAS de colonne de création
 *    (cf. dictionnaire). Conséquence pour la pagination : clé keyset
 *    basée sur `(lower(period) DESC, id DESC)` — naturel pour un
 *    catalogue de périodes (les plus récentes en premier).
 *
 * ⚠️ **Pas de `delete`** — aucune écriture ne référence une période
 *    directement (FK), donc la suppression serait techniquement
 *    possible. Mais la suppression d'une période validée casserait la
 *    traçabilité (`accounting_entries_guard` vérifie l'appartenance à
 *    une période ouverte). Le repo n'expose PAS de `delete()` — une
 *    période se clôt, elle ne se supprime pas.
 *
 * ⚠️ **Pas de `update`** — une période `open` n'a que ses bornes, qui
 *    sont immuables (sinon le workflow `open → closed` perdrait son
 *    sens). La seule mutation = `close()`.
 *
 * ⚠️ **`closed_at` / `closed_by`** — remplis ENSEMBLE via `close()`.
 *    La contrainte `accounting_periods_closure`
 *    (`status = 'closed'` ⇔ `closed_at IS NOT NULL AND closed_by IS NOT NULL`)
 *    enforce la cohérence.
 *
 * Dépend de :
 *   - `zod` (validation runtime — source de vérité)
 *   - `@nestjs/swagger` (ApiProperty / ApiPropertyOptional — OpenAPI)
 *   - `class-validator` (validation déclarative OpenAPI uniquement)
 *
 * Ressources DB touchées : AUCUNE (ce fichier ne fait pas de SQL).
 *
 * Migrations d'origine :
 *   - `0003_organizations_access`
 *   - `0011_row_level_security`
 */

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { z } from 'zod';

// ══════════════════════════════════════════════════════════════════════════════
// CONSTANTES CANONIQUES
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Enum PostgreSQL `period_status` — état d'une période comptable.
 *
 * Transitions autorisées (`state_transitions`, entité `accounting_period`) :
 *   open   → closed
 *   closed → ∅ (terminal)
 */
export const PERIOD_STATUSES = ['open', 'closed'] as const;
export type PeriodStatus = (typeof PERIOD_STATUSES)[number];

/**
 * Regex d'une date calendaire `YYYY-MM-DD`. Utilisée pour valider les
 * bornes `periodFrom` / `periodTo` avant conversion `daterange`.
 */
export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Pagination keyset `(lower(period) DESC, id DESC)`. `limit` borné
 * (200 = plafond global du projet).
 */
const PAGINATION_SCHEMA = {
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().optional(),
};

// ══════════════════════════════════════════════════════════════════════════════
// SCHÉMAS ZOD — SOURCE DE VÉRITÉ RUNTIME
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Filtres + pagination de `GET /v1/accounting/periods`.
 *
 * Filtres :
 *   - `status` — `open` ou `closed`
 *   - `cursor` / `limit` — pagination keyset
 *     (tri `periodFrom DESC, id DESC`)
 */
export const ListAccountingPeriodsQuerySchema = z
  .object({
    limit: PAGINATION_SCHEMA.limit,
    cursor: PAGINATION_SCHEMA.cursor,
    status: z.enum(PERIOD_STATUSES).optional(),
  })
  .strict();

export type ListAccountingPeriodsQuery = z.infer<
  typeof ListAccountingPeriodsQuerySchema
>;

/**
 * Corps de `POST /v1/accounting/periods`.
 *
 * ⚠️ **`organizationId` ABSENT** — déduit de `ctx.organizationId`
 *    (`OrganizationGuard`).
 *
 * ⚠️ **`status` ABSENT** — toujours `'open'` à la création (workflow).
 *
 * ⚠️ **`periodFrom` ≤ `periodTo`** — enforced par le `.refine()`
 *    ci-dessous. Représentation INCLUSIVE des deux bornes (voir JSDoc
 *    en tête de fichier pour la conversion `daterange`).
 *
 * ⚠️ **Chevauchement** — si une période existante de la même org
 *    chevauche `[periodFrom, periodTo]`, SQLSTATE 23P01
 *    (`exclusion_violation`, EXCLUDE gist) → **409** via le filtre.
 *    Le use-case peut faire un pré-check via
 *    `findOverlapping()` pour un message plus clair.
 */
export const CreateAccountingPeriodSchema = z
  .object({
    periodFrom: z.string().regex(DATE_REGEX, 'Date YYYY-MM-DD attendue'),
    periodTo: z.string().regex(DATE_REGEX, 'Date YYYY-MM-DD attendue'),
  })
  .strict()
  .refine((dto) => dto.periodFrom <= dto.periodTo, {
    message: '`periodTo` doit être ≥ `periodFrom` (bornes inclusives)',
    path: ['periodTo'],
  });

export type CreateAccountingPeriodDto = z.infer<
  typeof CreateAccountingPeriodSchema
>;

// ══════════════════════════════════════════════════════════════════════════════
// CLASSES OPENAPI — RÉPONSES
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Réponse publique d'une période comptable.
 */
export class AccountingPeriodResponse {
  @ApiProperty({
    description: 'UUID de la période.',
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
      'Borne BASSE de la période — INCLUSIVE (YYYY-MM-DD). ' +
      'Correspond à `lower(period)` en base.',
    format: 'date',
    example: '2026-01-01',
  })
  periodFrom!: string;

  @ApiProperty({
    description:
      'Borne HAUTE de la période — INCLUSIVE (YYYY-MM-DD). ' +
      'Correspond à `(upper(period) - 1 jour)` en base (le `daterange` ' +
      'PostgreSQL est `[lower, upper)` — la conversion rend la borne ' +
      'haute inclusive côté client).',
    format: 'date',
    example: '2026-01-31',
  })
  periodTo!: string;

  @ApiProperty({
    description: 'Statut : `open` (mutable via close) ou `closed` (terminal).',
    enum: PERIOD_STATUSES,
    example: 'open',
  })
  status!: PeriodStatus;

  @ApiPropertyOptional({
    description:
      'Date et heure de clôture (UTC). `null` tant que `status = open`.',
    format: 'date-time',
    nullable: true,
  })
  closedAt!: string | null;

  @ApiPropertyOptional({
    description:
      'UUID de l’utilisateur qui a clôturé. `null` tant que ' +
      '`status = open`.',
    format: 'uuid',
    nullable: true,
  })
  closedBy!: string | null;
}

/**
 * Réponse paginée de `GET /v1/accounting/periods`.
 */
export class ListAccountingPeriodsResponseDto {
  @ApiProperty({
    description: 'Liste des périodes de la page courante.',
    type: [AccountingPeriodResponse],
  })
  items!: AccountingPeriodResponse[];

  @ApiPropertyOptional({
    description:
      'Curseur opaque base64url pour la page suivante. `null` si ' +
      'dernière page. Encodage interne : `{d: "YYYY-MM-DD", i: uuid}` ' +
      '(clé composite `periodFrom` + `id`).',
    nullable: true,
    example: 'eyJkIjoiMjAyNi0wMS0wMSIsImkiOiIuLi4ifQ',
  })
  nextCursor!: string | null;
}

// ══════════════════════════════════════════════════════════════════════════════
// CLASSES OPENAPI — CORPS DE REQUÊTE
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Corps OpenAPI de `POST /v1/accounting/periods`.
 */
export class CreateAccountingPeriodRequest {
  @ApiProperty({
    description: 'Borne basse de la période — INCLUSIVE (YYYY-MM-DD).',
    format: 'date',
    example: '2026-01-01',
  })
  @IsString()
  @Matches(DATE_REGEX)
  periodFrom!: string;

  @ApiProperty({
    description:
      'Borne haute de la période — INCLUSIVE (YYYY-MM-DD). ' +
      'Doit être ≥ `periodFrom`.',
    format: 'date',
    example: '2026-01-31',
  })
  @IsString()
  @Matches(DATE_REGEX)
  periodTo!: string;
}

/**
 * Filtres OpenAPI de `GET /v1/accounting/periods`.
 */
export class ListAccountingPeriodsQueryDto {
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
    example: 'eyJkIjoiMjAyNi0wMS0wMSIsImkiOiIuLi4ifQ',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  cursor?: string;

  @ApiPropertyOptional({
    description: 'Filtrer par statut.',
    enum: PERIOD_STATUSES,
    example: 'open',
  })
  @IsOptional()
  @IsIn(PERIOD_STATUSES)
  status?: PeriodStatus;
}
