/**
 * Rôle : Schémas Zod (source de vérité runtime) + classes class-validator
 * (documentation OpenAPI uniquement) de la table `accounting_categories`
 * — catégories de recettes et de dépenses propres à une organisation.
 *
 * ⚠️ **Table ORG-SCOPED** — chaque catégorie appartient à UNE organisation
 *    (`organization_id` NOT NULL, FK → `organizations.id`). La RLS de la
 *    table (`accounting_categories_org_isolation`, migration
 *    `0011_row_level_security`) filtre par
 *    `organization_id = ANY(app_organization_ids())` — un user ne voit
 *    que les catégories des orgs dont il est membre actif.
 *
 * ⚠️ **Unicité métier COMPOSITE `(organization_id, kind, code)`** — deux
 *    catégories de même `code` peuvent coexister si elles sont de `kind`
 *    différent (`income` vs `expense`) OU dans des orgs différentes.
 *    Un doublon sur le triplet → SQLSTATE 23505 sur
 *    `accounting_categories_organization_id_kind_code_key` → **409**
 *    via le filtre global.
 *
 * ⚠️ **Champs IMMUABLES** : `organizationId` (FK scoping), `kind`
 *    (catégorie sémantique — renommer casserait les écritures passées),
 *    `code` (référence stable — utilisé dans `accounting_entries.
 *    category_id`). Seuls `label` et `isActive` sont modifiables via
 *    `PATCH`.
 *
 * ⚠️ **Pas de catégories globales** — décision D-005 encore ouverte. Il
 *    n'y a PAS de catégories `organization_id = NULL` système. Chaque
 *    organisation crée les siennes (via `CreateOrganizationUseCase`
 *    qui seed un jeu par défaut, ou via l'API admin org).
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
const PAGINATION_SCHEMA: {
  limit: z.ZodDefault<z.ZodNumber>;
  cursor: z.ZodOptional<z.ZodString>;
} = {
  limit: z.number().int().min(1).max(200).default(50),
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
     * Unique par couple `(organizationId, kind)`. Immuable après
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
 * (7 champs) — adaptée à l'UI de gestion des catégories + au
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

  /**
   * UUID de l'organisation propriétaire. Déduit de
   * `ctx.organizationId` à la création, immuable.
   */
  @ApiProperty({
    description:
      'UUID de l’organisation propriétaire. Déduit de ' +
      '`ctx.organizationId` à la création, immuable.',
    format: 'uuid',
  })
  organizationId!: string;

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
   * Unique par couple `(organizationId, kind)`.
   */
  @ApiProperty({
    description:
      'Code technique stable (snake_case). **Immuable après création.** ' +
      'Unique par couple `(organizationId, kind)`.',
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
   * Code technique stable (snake_case, unique par couple
   * `(kind, code)` dans l'organisation).
   */
  @ApiProperty({
    description:
      'Code technique (snake_case, unique par couple `(kind, code)` ' +
      'dans l’organisation).',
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
