/**
 * Rôle : Schémas Zod (source de vérité runtime) + classes class-validator
 * (documentation OpenAPI uniquement) de la table `accounting_categories`
 * — catégories de recettes et de dépenses propres à une organisation.
 *
 * La table contient deux portées : les catégories système partagées
 * (`is_system = true`, `organization_id = null`) et les catégories propres
 * à une organisation (`is_system = false`, organisation non nulle). Les
 * catégories système sont lisibles dans les espaces comptables et utilisables
 * par leurs écritures; leur administration est réservée à la plateforme.
 *
 * Les catégories d'organisation sont uniques par
 * `(organization_id, kind, code)` et les catégories système par
 * `(kind, code)`. Une catégorie système partagée peut avoir le même code
 * qu'une catégorie d'organisation.
 *
 * ⚠️ **Champs IMMUABLES** : `organizationId` (FK scoping), `kind`
 *    (catégorie sémantique — renommer casserait les écritures passées),
 *    `code` (référence stable — utilisé dans `accounting_entries.
 *    category_id`). Seuls `label` et `isActive` sont modifiables via
 *    `PATCH`.
 *
 * Les organisations peuvent utiliser les catégories système partagées et
 * conserver leurs propres catégories. Les écritures et les correspondances
 * comptables valident la portée de l'organisation en base.
 *
 * ⚠️ **`is_active` défaut DB `TRUE`** — une catégorie créée est
 *    immédiatement sélectionnable dans le formulaire d'écriture. Pour
 *    la retirer des propositions (sans casser les écritures existantes),
 *    `PATCH { isActive: false }` (soft-disable).
 *
 * ⚠️ **DELETE = hard DELETE** — la contrainte FK
 *    `accounting_entries_category_id_organization_id_fkey`
 *    (NO ACTION) bloque la suppression si la catégorie est référencée
 *    par au moins une écriture → SQLSTATE 23503 → **409** via le
 *    filtre. Aucune alternative (pas de soft-delete dédié) — utiliser
 *    `isActive: false`.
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

// ══════════════════════════════════════════════════════════════════════════════
// CONSTANTES CANONIQUES
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Enum PostgreSQL `entry_kind` (migration `0003_organizations_access`).
 * Partagé entre `accounting_categories.kind` et `accounting_entries.kind`
 * — les deux tables utilisent le MÊME enum natif.
 *
 * - `income`  : recette (vente, subvention, remboursement reçu)
 * - `expense` : dépense (achat, charge, salaire, taxe)
 *
 * ⚠️ **Exporté publiquement** — les DTOs de `accounting-entries` doivent
 *    réutiliser cette constante pour rester alignés sur l'enum PG.
 */
export const ACCOUNTING_ENTRY_KINDS: readonly ['income', 'expense'] = [
  'income',
  'expense',
] as const;

/**
 * Type union des natures d'écriture comptable. Dérivé de
 * `ACCOUNTING_ENTRY_KINDS` — un ajout dans le tuple propage
 * automatiquement le type.
 */
export type AccountingEntryKind = (typeof ACCOUNTING_ENTRY_KINDS)[number];

/**
 * Regex du `code` de catégorie — alignée sur
 * `accounting_categories_code_check` (`code ~ '^[a-z0-9_]+$'`).
 *
 * Convention de nommage recommandée (non imposée par la DB) :
 *   - `sales_food`      (recette restauration)
 *   - `supplies_office` (dépense fournitures bureau)
 *   - `salaries`        (dépense salaires)
 *
 * Le préfixe dépend du `kind` mais n'est pas vérifié côté DB — c'est une
 * convention de seed/UX.
 */
export const ACCOUNTING_CATEGORY_CODE_REGEX: RegExp = /^[a-z0-9_]+$/;

/**
 * Pagination keyset `(created_at DESC, id DESC)`. `limit` borné pour
 * éviter les abus (max 200 = plafond global du projet).
 *
 * ⚠️ **Constante partagée entre schémas** — le `PAGINATION_SCHEMA`
 *    inline évite de dupliquer les règles `limit`/`cursor` sur chaque
 *    `List*QuerySchema` de la feature. Si un besoin diverge (ex. une
 *    route qui autorise `limit=500`), ne PAS modifier cette constante
 *    — créer un schéma dédié.
 */
const PAGINATION_SCHEMA = {
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().optional(),
};

// ══════════════════════════════════════════════════════════════════════════════
// SCHÉMAS ZOD — SOURCE DE VÉRITÉ RUNTIME
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Filtres + pagination de `GET /v1/accounting/categories`.
 *
 * Filtres :
 *   - `kind`      — `income` ou `expense`
 *   - `isActive`  — catégories actives uniquement
 *   - `q`         — recherche ILIKE sur `label` (et `code` en bonus)
 *   - `cursor` / `limit` — pagination keyset
 *     (tri `createdAt DESC, id DESC`)
 */
export const ListAccountingCategoriesQuerySchema = z
  .object({
    /** Nombre max de résultats par page (1–200, défaut 50). */
    limit: PAGINATION_SCHEMA.limit,
    /** Curseur opaque base64url de la page précédente. */
    cursor: PAGINATION_SCHEMA.cursor,
    /** Filtrer par nature (`income` | `expense`). */
    kind: z.enum(ACCOUNTING_ENTRY_KINDS).optional(),
    /**
     * Filtrer par état d'activation. Accepte `boolean` ou
     * `'true'`/`'false'` (transform → boolean). Absent = toutes
     * (actives + désactivées).
     */
    isActive: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .transform((v) => v === true || v === 'true')
      .optional(),
    /** Recherche ILIKE sur `label` et `code` (1–100 chars). */
    q: z.string().trim().min(1).max(100).optional(),
  })
  .strict();

/**
 * Type inféré des query params de `GET /v1/accounting/categories`.
 */
export type ListAccountingCategoriesQuery = z.infer<
  typeof ListAccountingCategoriesQuerySchema
>;

/**
 * Filtres de la liste de gestion plateforme. La portée `system` exclut
 * `organizationId`; la portée `organization` peut être filtrée par UUID.
 */
export const ListPlatformAccountingCategoriesQuerySchema =
  ListAccountingCategoriesQuerySchema.extend({
    scopeKind: z.enum(['system', 'organization']).optional(),
    organizationId: z.string().uuid().optional(),
  })
    .strict()
    .superRefine((query, context) => {
      if (query.scopeKind === 'system' && query.organizationId) {
        context.addIssue({
          code: 'custom',
          path: ['organizationId'],
          message: 'Une catégorie système ne peut pas cibler une organisation.',
        });
      }
    });

/** Type inféré des filtres de la liste plateforme. */
export type ListPlatformAccountingCategoriesQuery = z.infer<
  typeof ListPlatformAccountingCategoriesQuerySchema
>;

/**
 * Corps de `POST /v1/accounting/categories`.
 *
 * ⚠️ **`organizationId` ABSENT** — déduit de `ctx.organizationId`
 *    (`OrganizationGuard`). Le client n'a pas à le fournir.
 *
 * ⚠️ **Unicité composite** — un doublon sur
 *    `(organizationId, kind, code)` → SQLSTATE 23505 → **409** via
 *    le filtre global.
 *
 * ⚠️ **`isActive` défaut `TRUE`** — une catégorie créée est
 *    immédiatement sélectionnable.
 */
export const CreateAccountingCategorySchema = z
  .object({
    /**
     * Nature de la catégorie : `income` (recette) ou `expense`
     * (dépense). Immuable après création.
     */
    kind: z.enum(ACCOUNTING_ENTRY_KINDS),
    /**
     * Code technique stable (snake_case `[a-z0-9_]+`, ≤ 60 chars).
     * Unique par couple `(kind, code)` dans sa portée. Immuable après
     * création.
     */
    code: z
      .string()
      .trim()
      .regex(
        ACCOUNTING_CATEGORY_CODE_REGEX,
        'Code technique attendu (snake_case : `[a-z0-9_]+`)',
      )
      .max(60),
    /**
     * Libellé affiché (1–120 chars). Modifiable via `PATCH`.
     */
    label: z.string().trim().min(1).max(120),
    /**
     * Catégorie active dès la création (défaut `true`). Une catégorie
     * inactive n'est pas proposée dans le formulaire d'écriture.
     */
    isActive: z.boolean().default(true),
  })
  .strict();

/**
 * Type inféré du corps de `POST /v1/accounting/categories`.
 */
export type CreateAccountingCategoryDto = z.infer<
  typeof CreateAccountingCategorySchema
>;

/**
 * Corps de création plateforme. Cette route ne crée que des catégories
 * système; les catégories organisationnelles passent par la route scoppée.
 * Le schéma strict partagé rejette notamment `scopeKind` et `organizationId`.
 */
export const CreatePlatformAccountingCategorySchema =
  CreateAccountingCategorySchema;

/** Type inféré du corps de création plateforme. */
export type CreatePlatformAccountingCategoryDto = z.infer<
  typeof CreatePlatformAccountingCategorySchema
>;

/**
 * Corps de `PATCH /v1/accounting/categories/:id`.
 *
 * ⚠️ **`kind` et `code` EXCLUS** — immuables après création :
 *      - `kind` change la sémantique de la catégorie — casserait le
 *        lien avec les écritures passées (une « catégorie recette »
 *        devenue « catégorie dépense » n'a aucun sens métier) ;
 *      - `code` est la référence stable utilisée par les seeds, les
 *        tests, et l'API publique.
 *    Seuls `label` et `isActive` sont modifiables.
 *
 * ⚠️ **Body vide accepté** — le repo retourne l'état courant sans
 *    UPDATE inutile (PATCH idempotent).
 */
export const UpdateAccountingCategorySchema = z
  .object({
    /**
     * Nouveau libellé (1–120 chars). Omis = pas d'UPDATE.
     */
    label: z.string().trim().min(1).max(120).optional(),
    /**
     * Activer/désactiver la catégorie. Utiliser `false` pour « retirer »
     * la catégorie d'usage sans la supprimer (soft-disable). Omis = pas
     * d'UPDATE.
     */
    isActive: z.boolean().optional(),
  })
  .strict();

/**
 * Type inféré du corps de `PATCH /v1/accounting/categories/:id`.
 */
export type UpdateAccountingCategoryDto = z.infer<
  typeof UpdateAccountingCategorySchema
>;

// ══════════════════════════════════════════════════════════════════════════════
// CLASSES OPENAPI — RÉPONSES
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Réponse publique d'une catégorie comptable.
 *
 * Représentation complète d'une ligne `accounting_categories`
 * (8 champs) — adaptée à l'UI de gestion des catégories + au
 * sélecteur du formulaire d'écriture.
 */
export class AccountingCategoryResponse {
  /**
   * UUID de la catégorie.
   */
  @ApiProperty({
    description: 'UUID de la catégorie.',
    format: 'uuid',
    example: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  })
  id!: string;

  /** Organisation propriétaire; `null` pour une catégorie système partagée. */
  @ApiProperty({
    description:
      'UUID de l’organisation propriétaire; null pour une catégorie système.',
    type: String,
    format: 'uuid',
    nullable: true,
  })
  organizationId!: string | null;

  /** Nom lisible de l'organisation, présent sur les réponses plateforme. */
  @ApiPropertyOptional({
    description:
      'Nom commercial, sinon nom légal, de l’organisation propriétaire.',
    type: String,
    nullable: true,
  })
  organizationName?: string | null;

  /** Vrai pour une catégorie système partagée, immuable après création. */
  @ApiProperty({
    description:
      'Vrai pour une catégorie système partagée; faux pour une catégorie propre à une organisation.',
    example: false,
  })
  isSystem!: boolean;

  /**
   * Nature : `income` (recette) ou `expense` (dépense). **Immuable
   * après création.**
   */
  @ApiProperty({
    description:
      'Nature : `income` (recette) ou `expense` (dépense). ' +
      '**Immuable après création.**',
    enum: ACCOUNTING_ENTRY_KINDS,
    example: 'income',
  })
  kind!: AccountingEntryKind;

  /**
   * Code technique stable (snake_case). **Immuable après création.**
   * Unique par couple `(kind, code)` dans sa portée.
   */
  @ApiProperty({
    description:
      'Code technique stable (snake_case). **Immuable après création.** ' +
      'Unique par couple `(kind, code)` dans sa portée.',
    pattern: '^[a-z0-9_]+$',
    maxLength: 60,
    example: 'sales_food',
  })
  code!: string;

  /**
   * Libellé affiché (1–120 chars). Modifiable via `PATCH`.
   */
  @ApiProperty({
    description: 'Libellé affiché (1–120 caractères).',
    minLength: 1,
    maxLength: 120,
    example: 'Ventes restauration',
  })
  label!: string;

  /**
   * Catégorie active — sélectionnable dans le formulaire d'écriture.
   * Une catégorie désactivée reste lisible (écritures historiques).
   */
  @ApiProperty({
    description:
      'Catégorie active — sélectionnable dans le formulaire d’écriture. ' +
      'Une catégorie désactivée reste lisible (écritures historiques).',
    example: true,
  })
  isActive!: boolean;

  /**
   * Date et heure de création (UTC, ISO 8601).
   */
  @ApiProperty({
    description: 'Date et heure de création (UTC).',
    format: 'date-time',
    example: '2026-01-15T08:00:00.000Z',
  })
  createdAt!: string;
}

/**
 * Réponse paginée de `GET /v1/accounting/categories`.
 */
export class ListAccountingCategoriesResponseDto {
  /**
   * Liste des catégories de la page courante.
   */
  @ApiProperty({
    description: 'Liste des catégories de la page courante.',
    type: [AccountingCategoryResponse],
  })
  items!: AccountingCategoryResponse[];

  /**
   * Curseur opaque base64url pour la page suivante. `null` si dernière
   * page. Encodage interne : `{createdAt, id}` (clé composite).
   */
  @ApiPropertyOptional({
    type: String,
    description:
      'Curseur opaque base64url pour la page suivante. `null` si ' +
      'dernière page. Encodage interne : `{createdAt, id}` (clé ' +
      'composite).',
    nullable: true,
    example:
      'eyJjcmVhdGVkQXQiOiIyMDI2LTAxLTE1VDA4OjAwOjAwLjAwMFoiLCJpZCI6Ii4uLiJ9',
  })
  nextCursor!: string | null;
}

// ══════════════════════════════════════════════════════════════════════════════
// CLASSES OPENAPI — CORPS DE REQUÊTE
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Corps OpenAPI de `POST /v1/accounting/categories`.
 *
 * Représentation OpenAPI uniquement — voir
 * `CreateAccountingCategorySchema` pour la validation réelle. Les
 * décorateurs class-validator servent UNIQUEMENT à la doc Swagger ; le
 * `ZodValidationPipe` fait la validation runtime.
 */
export class CreateAccountingCategoryRequest {
  /**
   * Nature : `income` (recette) ou `expense` (dépense).
   */
  @ApiProperty({
    description: 'Nature : `income` (recette) ou `expense` (dépense).',
    enum: ACCOUNTING_ENTRY_KINDS,
    example: 'income',
  })
  @IsIn(ACCOUNTING_ENTRY_KINDS)
  kind!: AccountingEntryKind;

  /**
   * Code technique stable (snake_case, unique par nature dans sa portée).
   */
  @ApiProperty({
    description:
      'Code technique (snake_case, unique pour cette nature dans sa portée).',
    pattern: '^[a-z0-9_]+$',
    maxLength: 60,
    example: 'sales_food',
  })
  @IsString()
  @Matches(ACCOUNTING_CATEGORY_CODE_REGEX)
  @MaxLength(60)
  code!: string;

  /**
   * Libellé affiché (1–120 chars).
   */
  @ApiProperty({
    description: 'Libellé affiché (1–120 caractères).',
    minLength: 1,
    maxLength: 120,
    example: 'Ventes restauration',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  label!: string;

  /**
   * Catégorie active dès la création (défaut `true`). Une catégorie
   * inactive n'est pas proposée dans le formulaire d'écriture.
   */
  @ApiPropertyOptional({
    description:
      'Catégorie active dès la création (défaut : `true`). Une catégorie ' +
      'inactive n’est pas proposée dans le formulaire d’écriture.',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

/**
 * Corps OpenAPI de `PATCH /v1/accounting/categories/:id`.
 *
 * Représentation OpenAPI uniquement — voir
 * `UpdateAccountingCategorySchema` pour la validation réelle. Seuls
 * `label` et `isActive` sont modifiables (`kind` et `code` immuables).
 */
export class UpdateAccountingCategoryRequest {
  /**
   * Nouveau libellé (1–120 chars). Omis = pas d'UPDATE.
   */
  @ApiPropertyOptional({
    description: 'Nouveau libellé (1–120 caractères).',
    minLength: 1,
    maxLength: 120,
    example: 'Ventes restauration (2026)',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  label?: string;

  /**
   * Activer/désactiver la catégorie. Utiliser `false` pour « retirer »
   * la catégorie d'usage sans la supprimer (soft-disable).
   */
  @ApiPropertyOptional({
    description:
      'Activer/désactiver la catégorie. Utiliser `false` pour ' +
      '« retirer » la catégorie d’usage sans la supprimer ' +
      '(soft-disable).',
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

/**
 * Filtres OpenAPI de `GET /v1/accounting/categories`.
 *
 * Tous optionnels — un GET sans query retourne la première page
 * (limit=50, tri `createdAt DESC, id DESC`).
 */
export class ListAccountingCategoriesQueryDto {
  /**
   * Nombre maximum de résultats par page (1–200, défaut 50).
   */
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

  /**
   * Curseur opaque base64url de la page précédente. Absent pour la
   * première page.
   */
  @ApiPropertyOptional({
    description:
      'Curseur opaque base64url de la page précédente. Absent pour la ' +
      'première page.',
    example: 'eyJjcmVhdGVkQXQiOiIuLi4ifQ',
  })
  @IsOptional()
  @IsString()
  cursor?: string;

  /**
   * Filtrer par nature (`income` | `expense`).
   */
  @ApiPropertyOptional({
    description: 'Filtrer par nature.',
    enum: ACCOUNTING_ENTRY_KINDS,
    example: 'income',
  })
  @IsOptional()
  @IsIn(ACCOUNTING_ENTRY_KINDS)
  kind?: AccountingEntryKind;

  /**
   * Filtrer par état d'activation. Absent = toutes (actives +
   * désactivées).
   */
  @ApiPropertyOptional({
    description:
      'Filtrer par état d’activation. Absent = toutes (actives + ' +
      'désactivées).',
    enum: ['true', 'false'],
    example: 'true',
  })
  @IsOptional()
  @IsIn(['true', 'false'])
  isActive?: string;

  /**
   * Recherche ILIKE sur `label` et `code` (1–100 chars).
   */
  @ApiPropertyOptional({
    description: 'Recherche ILIKE sur `label` et `code`. 1–100 caractères.',
    minLength: 1,
    maxLength: 100,
    example: 'vente',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
}

/** Filtres OpenAPI de `GET /v1/accounting/platform-categories`. */
export class ListPlatformAccountingCategoriesQueryDto extends ListAccountingCategoriesQueryDto {
  /** Portée à inclure dans la liste plateforme. */
  @ApiPropertyOptional({
    description: 'Portée de la catégorie.',
    enum: ['system', 'organization'],
  })
  @IsOptional()
  @IsIn(['system', 'organization'])
  scopeKind?: 'system' | 'organization';

  /** Restreint la liste à une organisation propriétaire. */
  @ApiPropertyOptional({
    description: 'UUID de l’organisation propriétaire.',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  organizationId?: string;
}

/** Corps OpenAPI de `POST /v1/accounting/platform-categories` (catégorie système). */
export class CreatePlatformAccountingCategoryRequest extends CreateAccountingCategoryRequest {}
