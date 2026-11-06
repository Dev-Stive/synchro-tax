/**
 * Rôle : Schémas Zod (source de vérité runtime) + classes class-validator
 * (documentation OpenAPI) des **catégories hiérarchiques de produits**
 * (`product_categories`, migration 0018). Org-scoped — chaque organisation
 * définit son propre arbre de catégories (pas de catégories globales).
 *
 * ⚠️ **Hiérarchie via auto-référence** — `parent_id` pointe vers une
 *    autre catégorie de la **même organisation** (FK composite
 *    `(parent_id, organization_id) → (id, organization_id)`).
 *    Le CHECK `product_categories_no_self_parent` interdit `parent_id = id`.
 *
 *    **Aucune protection contre les cycles** au niveau DB — c'est le
 *    **service** qui doit vérifier avant tout `UPDATE parent_id` :
 *    ```sql
 *    WITH RECURSIVE ancestors AS (
 *      SELECT id, parent_id FROM product_categories
 *       WHERE id = $newParentId AND organization_id = $orgId
 *      UNION ALL
 *      SELECT c.id, c.parent_id FROM product_categories c
 *        JOIN ancestors a ON a.parent_id = c.id
 *    )
 *    SELECT EXISTS (SELECT 1 FROM ancestors WHERE id = $categoryId);
 *    ```
 *    Si vrai → 422 `categories.cycle_detected`. Sinon INSERT/UPDATE
 *    autorisé.
 *
 * ⚠️ **`code` IMMUABLE après création** — `(organization_id, code)` est
 *    unique et sert de **référence stable** dans :
 *    - les exports CSV (`product.category_code`),
 *    - les webhooks (`invoices/issued` payload),
 *    - les règles d'automatisation futures.
 *    Changer un `code` casserait ces références silencieusement. Pour
 *    "renommer" un code, créer une nouvelle catégorie + migrer les
 *    articles + soft-disable l'ancienne. Exclus de
 *    `UpdateCategorySchema`.
 *
 * ⚠️ **`DELETE` = soft-disable uniquement** — pas de `DELETE` HTTP. La
 *    FK `catalog_items_category_fk` (NO ACTION) bloque la suppression
 *    d'une catégorie référencée par un article (SQLSTATE 23503). Pour
 *    "retirer" une catégorie : `PATCH { isActive: false }`. Les enfants
 *    et les articles restent en base — la hiérarchie est conservée pour
 *    l'historique, mais la catégorie n'apparaît plus dans les nouvelles
 *    sélections (le service filtre `WHERE is_active = TRUE`).
 *
 * ⚠️ **`parentId` — FK composite (même organisation)** — PostgreSQL
 *    rejette un `parent_id` qui pointerait vers une catégorie d'une
 *    AUTRE organisation (SQLSTATE 23503 → 400 ou 404 selon le filtre
 *    d'erreurs global). Le client ne peut PAS créer de lien
 *    cross-organisation, même s'il connaît l'UUID.
 *
 * ⚠️ **`imageUrl` et `iconName`** — purement cosmétiques (affichage
 *    marketplace, formulaire admin). `imageUrl` doit être HTTPS (CHECK
 *    DB `image_url ~ '^https://'`). `iconName` référence une icône de
 *    la bibliothèque frontend (lucide-react, heroicons…) — pas de
 *    validation serveur (l'admin peut saisir n'importe quelle clé, le
 *    frontend fallback sur une icône par défaut).
 *
 * ⚠️ **Endpoint `/tree`** — `GET /v1/marketplace/categories/tree`
 *    retourne l'arbre complet (racines + descendants récursifs) en une
 *    seule requête (`WITH RECURSIVE`). Pas de pagination — la hiérarchie
 *    est naturellement bornée (rarement > 500 catégories par org). Si
 *    le volume explose (rare), `maxDepth` permet de tronquer à la
 *    profondeur N.
 *
 * Dépend de :
 *   - `zod` (validation runtime — source de vérité)
 *   - `@nestjs/swagger` (ApiProperty / ApiPropertyOptional — OpenAPI)
 *   - `class-validator` (validation déclarative OpenAPI uniquement)
 *
 * Ressources DB touchées : AUCUNE (ce fichier ne fait pas de SQL).
 *
 * Migrations d'origine :
 *   - `0018_commerce_payroll` (create product_categories)
 *   - `0021_rls_supabase_hardening` (RLS tenant_isolation)
 *   - `0024_organization_marketplace` (utilisée par v_public_catalog_items)
 */

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBooleanString,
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

// ════════════════════════════════════════════════════════════════════════════
// CONSTANTES CANONIQUES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Regex `code` d'une catégorie — alignée sur
 * `product_categories_code_check` (`^[a-z0-9_]{1,40}$`). Snake_case
 * minuscule : lettres `a-z`, chiffres `0-9`, underscore `_`. Pas de tiret
 * (contrairement au slug), car le `code` sert de clé programmatique dans
 * les exports et webhooks — un underscore est moins ambigu dans les CSV.
 *
 * @example
 *   'vetements'      ✓
 *   'chaussures_homme' ✓
 *   'Vetements'      ✗ (majuscule)
 *   'vetements-homme' ✗ (tiret)
 */
export const CATEGORY_CODE_REGEX = /^[a-z0-9_]{1,40}$/;

/** Longueur max du `code`. */
export const CATEGORY_CODE_MAX = 40;

/**
 * Bornes du `name` — alignées sur `product_categories_name_check`
 * (`char_length(btrim(name)) BETWEEN 1 AND 100`).
 */
export const CATEGORY_NAME_MIN = 1;
export const CATEGORY_NAME_MAX = 100;

/**
 * Longueur max de `description` — alignée sur
 * `product_categories_description_check` (`description IS NULL OR
 * char_length(description) <= 2000`).
 */
export const CATEGORY_DESCRIPTION_MAX = 2000;

/**
 * Longueur max de `iconName` — alignée sur
 * `product_categories_icon_name_check` (`icon_name IS NULL OR
 * char_length(icon_name) <= 60`).
 */
export const CATEGORY_ICON_NAME_MAX = 60;

/**
 * Bornes de `sortOrder` — smallint PostgreSQL (`-32768..32767`), mais
 * l'API restreint à `0..32767` (choix UX : ordre d'affichage positif).
 * Les valeurs négatives restent accessibles via SQL admin si nécessaire
 * (priorité "toujours en tête").
 */
export const CATEGORY_SORT_ORDER_MIN = 0;
export const CATEGORY_SORT_ORDER_MAX = 32767;

/**
 * Regex d'une URL HTTPS — alignée sur
 * `product_categories_image_url_check` (`image_url ~ '^https://'`).
 */
export const HTTPS_URL_REGEX = /^https:\/\//;

/**
 * Plafond de pagination pour `GET /categories`. 100 catégories/page
 * suffit largement (un catalogue typique a < 100 catégories racines
 * + enfants confondus).
 */
export const CATEGORIES_LIMIT_MAX = 100;
export const CATEGORIES_LIMIT_DEFAULT = 50;

/**
 * Profondeur maximale de l'arbre pour `GET /categories/tree`.
 * - `1` = racines seules (équivalent `?rootOnly=true` sur list)
 * - `5` = défaut raisonnable (5 niveaux couvrent 99 % des cas)
 * - `10` = plafond anti-DoS (un arbre trop profond explose le payload
 *   JSON et la mémoire ; au-delà, découper en requêtes successives)
 */
export const CATEGORY_TREE_DEPTH_MIN = 1;
export const CATEGORY_TREE_DEPTH_MAX = 10;
export const CATEGORY_TREE_DEPTH_DEFAULT = 5;

// ════════════════════════════════════════════════════════════════════════════
// SCHÉMAS ZOD — ADMIN
// ════════════════════════════════════════════════════════════════════════════

/**
 * Corps de `POST /v1/marketplace/categories` — création d'une catégorie
 * par l'admin d'une organisation.
 *
 * ⚠️ `organizationId` n'est PAS dans le body — déduit de
 *    `ctx.organizationId` (posé par `OrganizationGuard`).
 *
 * ⚠️ `parentId` — si fourni, doit pointer vers une catégorie de la
 *    **même organisation** (FK composite). Le service doit aussi vérifier
 *    qu'il n'y a pas de cycle (impossible à la création puisque la
 *    catégorie n'existe pas encore — mais obligatoire à l'UPDATE).
 */
export const CreateCategorySchema = z
  .object({
    /** Code snake_case unique par organisation (immuable après création). */
    code: z
      .string()
      .trim()
      .regex(CATEGORY_CODE_REGEX, 'Code snake_case minuscule (1–40 chars)')
      .max(CATEGORY_CODE_MAX),

    /** Nom affiché (1–100 chars, espaces de bord trimés). */
    name: z.string().trim().min(CATEGORY_NAME_MIN).max(CATEGORY_NAME_MAX),

    /** UUID de la catégorie parente (`null` = catégorie racine). */
    parentId: z.uuid().nullable().optional(),

    /** Description libre (max 2000 chars). */
    description: z
      .string()
      .trim()
      .max(CATEGORY_DESCRIPTION_MAX)
      .nullable()
      .optional(),

    /** URL HTTPS de l'image de couverture (marketplace). */
    imageUrl: z.string().regex(HTTPS_URL_REGEX).nullable().optional(),

    /** Nom d'icône (bibliothèque frontend, max 60 chars). */
    iconName: z
      .string()
      .trim()
      .max(CATEGORY_ICON_NAME_MAX)
      .nullable()
      .optional(),

    /**
     * Ordre d'affichage (0..32767, plus petit = plus haut).
     * Défaut DB `0`.
     */
    sortOrder: z
      .number()
      .int()
      .min(CATEGORY_SORT_ORDER_MIN)
      .max(CATEGORY_SORT_ORDER_MAX)
      .optional(),

    /** Catégorie active dès la création (défaut DB `true`). */
    isActive: z.boolean().optional(),
  })
  .strict();

export type CreateCategoryDto = z.infer<typeof CreateCategorySchema>;

/**
 * Corps de `PATCH /v1/marketplace/categories/:id` — mise à jour partielle.
 * Tous les champs optionnels.
 *
 * ⚠️ `code` **exclu** — immuable (référence stable exports/webhooks).
 *
 * ⚠️ `parentId` — changement **risqué**. Le service DOIT vérifier
 *    l'absence de cycle avant l'UPDATE (aucune protection DB). Un
 *    `parentId = id` est rejeté par le CHECK `product_categories_no_self_parent`
 *    (SQLSTATE 23514 → 422). Un cycle (A → B → A) DOIT être détecté par
 *    le service via `WITH RECURSIVE` avant UPDATE (sinon 500 au moment
 *    du prochain SELECT récursif).
 */
export const UpdateCategorySchema = z
  .object({
    /** Nouveau nom (1–100 chars). */
    name: z
      .string()
      .trim()
      .min(CATEGORY_NAME_MIN)
      .max(CATEGORY_NAME_MAX)
      .optional(),

    /** Nouvelle catégorie parente (`null` = promouvoir en racine). */
    parentId: z.uuid().nullable().optional(),

    /** Nouvelle description (`null` pour effacer). */
    description: z
      .string()
      .trim()
      .max(CATEGORY_DESCRIPTION_MAX)
      .nullable()
      .optional(),

    /** Nouvelle image de couverture (`null` pour effacer). */
    imageUrl: z.string().regex(HTTPS_URL_REGEX).nullable().optional(),

    /** Nouvelle icône (`null` pour effacer). */
    iconName: z
      .string()
      .trim()
      .max(CATEGORY_ICON_NAME_MAX)
      .nullable()
      .optional(),

    /** Nouvel ordre d'affichage. */
    sortOrder: z
      .number()
      .int()
      .min(CATEGORY_SORT_ORDER_MIN)
      .max(CATEGORY_SORT_ORDER_MAX)
      .optional(),

    /**
     * Soft-disable (`false`) ou réactivation (`true`). Un article
     * référençant cette catégorie n'est PAS supprimé (FK NO ACTION).
     */
    isActive: z.boolean().optional(),
  })
  .strict();

export type UpdateCategoryDto = z.infer<typeof UpdateCategorySchema>;

/**
 * Filtres de `GET /v1/marketplace/categories` (liste paginée).
 *
 * ⚠️ `parentId` accepte 3 états via preprocess HTTP :
 *    - `?parentId=<uuid>` → enfants directs de cette catégorie
 *    - `?parentId=null` ou `?parentId=` (vide) → catégories racines
 *    - absent → toutes les catégories (racines + enfants)
 */
export const ListCategoriesQuerySchema = z
  .object({
    /**
     * Filtrer par catégorie parente. `null` (ou chaîne vide) → racines.
     * Absent → toutes.
     */
    parentId: z.preprocess(
      (v) => (v === '' || v === 'null' ? null : v),
      z.uuid().nullable().optional(),
    ),

    /**
     * Filtrer par état. `true` = actives seulement, `false` = désactivées,
     * absent = toutes. Défaut côté service = actives seulement (le client
     * admin peut passer `false` pour voir les désactivées).
     */
    isActive: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .transform((v) => v === true || v === 'true')
      .optional(),

    /** Recherche ILIKE sur `name` et `code` (1–100 chars). */
    search: z.string().trim().min(1).max(100).optional(),

    /** Curseur opaque pour la page suivante (encodé `sort_order,name,id`). */
    cursor: z.string().max(500).optional(),

    /** Nombre max de résultats par page. */
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(CATEGORIES_LIMIT_MAX)
      .default(CATEGORIES_LIMIT_DEFAULT),
  })
  .strict();

export type ListCategoriesQuery = z.infer<typeof ListCategoriesQuerySchema>;

/**
 * Filtres de `GET /v1/marketplace/categories/tree` (arbre complet).
 *
 * ⚠️ Pas de pagination — l'arbre est borné par nature. `maxDepth` permet
 *    de tronquer côté serveur (protection anti-DoS sur des hiérarchies
 *    pathologiques).
 */
export const GetCategoryTreeQuerySchema = z
  .object({
    /** Inclure les catégories désactivées (`is_active = false`). */
    includeInactive: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .transform((v) => v === true || v === 'true')
      .default(false),

    /** Profondeur maximale retournée (racines = niveau 1). */
    maxDepth: z.coerce
      .number()
      .int()
      .min(CATEGORY_TREE_DEPTH_MIN)
      .max(CATEGORY_TREE_DEPTH_MAX)
      .default(CATEGORY_TREE_DEPTH_DEFAULT),
  })
  .strict();

export type GetCategoryTreeQuery = z.infer<typeof GetCategoryTreeQuerySchema>;

// ════════════════════════════════════════════════════════════════════════════
// CLASSES OPENAPI — RÉPONSES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Une catégorie — ligne complète de `product_categories` (hors
 * `organization_id`, qui est implicite côté admin puisque filtré par RLS).
 *
 * ⚠️ `organizationId` est **conservé** ici (contrairement à
 *    `CatalogItemResponse` où il apparaît) — le client admin peut
 *    éventuellement afficher l'org dans une vue cross-org future
 *    (plateforme). Coût payload négligeable.
 */
export class CategoryResponse {
  @ApiProperty({
    description: 'UUID de la catégorie.',
    format: 'uuid',
    example: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  })
  id!: string;

  @ApiProperty({
    description:
      "UUID de l'organisation propriétaire. Déduit de " +
      '`ctx.organizationId` à la création, immuable.',
    format: 'uuid',
  })
  organizationId!: string;

  /**
   * UUID de la catégorie parente. `null` = catégorie racine. Toujours dans la même organisation (FK
   * composite).
   */
  @ApiPropertyOptional({
    type: String,
    description:
      'UUID de la catégorie parente. `null` = catégorie racine. ' +
      'Toujours dans la même organisation (FK composite).',
    format: 'uuid',
    nullable: true,
  })
  parentId!: string | null;

  @ApiProperty({
    description:
      'Code snake_case unique par organisation. **Immuable** après ' +
      'création (référence stable exports/webhooks).',
    pattern: CATEGORY_CODE_REGEX.source,
    example: 'vetements',
  })
  code!: string;

  @ApiProperty({
    description: 'Nom affiché (1–100 chars).',
    minLength: CATEGORY_NAME_MIN,
    maxLength: CATEGORY_NAME_MAX,
    example: 'Vêtements',
  })
  name!: string;

  /**
   * Description libre (max 2000 chars).
   */
  @ApiPropertyOptional({
    type: String,
    description: 'Description libre (max 2000 chars).',
    nullable: true,
    example: 'Tout ce qui se porte sur le corps.',
  })
  description!: string | null;

  /**
   * URL HTTPS de l'image de couverture (marketplace). Optionnel — le frontend fallback sur l'image du
   * parent ou une bannière par défaut.
   */
  @ApiPropertyOptional({
    type: String,
    description:
      "URL HTTPS de l'image de couverture (marketplace). Optionnel — " +
      "le frontend fallback sur l'image du parent ou une bannière par défaut.",
    format: 'uri',
    nullable: true,
    example: 'https://cdn.guc.cm/categories/vetements.jpg',
  })
  imageUrl!: string | null;

  /**
   * Nom d'icône (bibliothèque frontend, ex. `shirt`, `footprints`). Pas de validation serveur — le
   * frontend fallback sur une icône par défaut si la clé est inconnue.
   */
  @ApiPropertyOptional({
    type: String,
    description:
      "Nom d'icône (bibliothèque frontend, ex. `shirt`, `footprints`). " +
      'Pas de validation serveur — le frontend fallback sur une icône ' +
      'par défaut si la clé est inconnue.',
    nullable: true,
    maxLength: CATEGORY_ICON_NAME_MAX,
    example: 'shirt',
  })
  iconName!: string | null;

  @ApiProperty({
    description:
      "Ordre d'affichage au sein de la fratrie (petites valeurs " +
      "d'abord, plage 0..32767).",
    minimum: CATEGORY_SORT_ORDER_MIN,
    maximum: CATEGORY_SORT_ORDER_MAX,
    example: 10,
  })
  sortOrder!: number;

  @ApiProperty({
    description:
      'Catégorie active — sélectionnable dans les nouvelles lignes de ' +
      'facture. Une catégorie désactivée reste lisible (articles ' +
      'historiques) mais exclue de `list` par défaut.',
    example: true,
  })
  isActive!: boolean;

  @ApiProperty({
    description: 'Date et heure de création (UTC).',
    format: 'date-time',
    example: '2026-01-15T08:00:00.000Z',
  })
  createdAt!: string;

  @ApiProperty({
    description: 'Date et heure de la dernière modification (UTC).',
    format: 'date-time',
    example: '2026-03-15T10:30:00.000Z',
  })
  updatedAt!: string;
}

/**
 * Nœud d'arbre — `CategoryResponse` enrichi de ses enfants récursifs.
 *
 * ⚠️ **Utilisé uniquement par `GET /categories/tree`.** L'endpoint
 *    `/categories` (liste paginée) retourne des `CategoryResponse` plats
 *    (sans `children`).
 *
 * ⚠️ **Pagination non supportée** sur `/tree` — la hiérarchie est bornée
 *    par `maxDepth`. Si le payload explose (> 1 Mo), le client doit
 *    utiliser `?maxDepth=2` + fetch itératif par parent.
 */
export class CategoryNode extends CategoryResponse {
  @ApiProperty({
    description: 'Sous-catégories récursives (peut être vide).',
    type: () => [CategoryNode],
    example: [],
  })
  children!: CategoryNode[];
}

/**
 * Réponse paginée de `GET /v1/marketplace/categories`.
 */
export class ListCategoriesResponseDto {
  @ApiProperty({
    description: 'Liste des catégories de la page courante (plates).',
    type: [CategoryResponse],
  })
  items!: CategoryResponse[];

  /**
   * Curseur opaque base64url pour la page suivante. `null` si dernière page. Encodage interne : `{so:
   * sortOrder, n: name, i: id}`.
   */
  @ApiPropertyOptional({
    type: String,
    description:
      'Curseur opaque base64url pour la page suivante. `null` si ' +
      'dernière page. Encodage interne : `{so: sortOrder, n: name, i: id}`.',
    nullable: true,
    example: 'eyJzbyI6MTAsIm4iOiJWZXRlbWVudHMiLCJpIjoiLi4uIn0',
  })
  nextCursor!: string | null;
}

/**
 * Réponse de `GET /v1/marketplace/categories/tree` — arbre complet
 * (racines + descendants jusqu'à `maxDepth`).
 */
export class CategoryTreeResponseDto {
  @ApiProperty({
    description:
      'Arbre complet des catégories (racines en tête). Chaque nœud ' +
      'contient ses `children` récursifs.',
    type: [CategoryNode],
  })
  items!: CategoryNode[];
}

// ════════════════════════════════════════════════════════════════════════════
// CLASSES OPENAPI — CORPS DE REQUÊTE
// ════════════════════════════════════════════════════════════════════════════

/**
 * Corps OpenAPI de `POST /v1/marketplace/categories` — miroir de
 * `CreateCategorySchema`.
 */
export class CreateCategoryRequest {
  @ApiProperty({
    description:
      'Code snake_case unique par organisation. **Immuable** après ' +
      'création (référence stable exports/webhooks).',
    pattern: CATEGORY_CODE_REGEX.source,
    maxLength: CATEGORY_CODE_MAX,
    example: 'vetements',
  })
  @IsString()
  @Matches(CATEGORY_CODE_REGEX)
  @MaxLength(CATEGORY_CODE_MAX)
  code!: string;

  @ApiProperty({
    description: 'Nom affiché (1–100 chars).',
    minLength: CATEGORY_NAME_MIN,
    maxLength: CATEGORY_NAME_MAX,
    example: 'Vêtements',
  })
  @IsString()
  @MinLength(CATEGORY_NAME_MIN)
  @MaxLength(CATEGORY_NAME_MAX)
  name!: string;

  /**
   * UUID de la catégorie parente (`null` = racine). Doit appartenir à la même organisation (FK
   * composite).
   */
  @ApiPropertyOptional({
    type: String,
    description:
      'UUID de la catégorie parente (`null` = racine). Doit appartenir ' +
      'à la même organisation (FK composite).',
    format: 'uuid',
    nullable: true,
  })
  @IsOptional()
  @IsUUID()
  parentId?: string | null;

  /**
   * Description libre (max 2000 chars).
   */
  @ApiPropertyOptional({
    type: String,
    description: 'Description libre (max 2000 chars).',
    maxLength: CATEGORY_DESCRIPTION_MAX,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(CATEGORY_DESCRIPTION_MAX)
  description?: string | null;

  /**
   * URL HTTPS de l'image de couverture (marketplace).
   */
  @ApiPropertyOptional({
    type: String,
    description: "URL HTTPS de l'image de couverture (marketplace).",
    format: 'uri',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @Matches(HTTPS_URL_REGEX)
  imageUrl?: string | null;

  /**
   * Nom d'icône (bibliothèque frontend, ex. `shirt`). Max 60 chars.
   */
  @ApiPropertyOptional({
    type: String,
    description:
      "Nom d'icône (bibliothèque frontend, ex. `shirt`). Max 60 chars.",
    maxLength: CATEGORY_ICON_NAME_MAX,
    nullable: true,
    example: 'shirt',
  })
  @IsOptional()
  @IsString()
  @MaxLength(CATEGORY_ICON_NAME_MAX)
  iconName?: string | null;

  @ApiPropertyOptional({
    description: "Ordre d'affichage (0..32767, plus petit = plus haut).",
    minimum: CATEGORY_SORT_ORDER_MIN,
    maximum: CATEGORY_SORT_ORDER_MAX,
    default: 0,
    example: 10,
  })
  @IsOptional()
  @IsInt()
  @Min(CATEGORY_SORT_ORDER_MIN)
  @Max(CATEGORY_SORT_ORDER_MAX)
  sortOrder?: number;

  @ApiPropertyOptional({
    description:
      'Catégorie active dès la création (défaut `true`). Une catégorie ' +
      "inactive n'est pas proposée dans les nouvelles lignes de facture.",
    default: true,
    example: true,
  })
  @IsOptional()
  @IsBooleanString()
  isActive?: string;
}

/**
 * Corps OpenAPI de `PATCH /v1/marketplace/categories/:id` — miroir de
 * `UpdateCategorySchema`.
 *
 * ⚠️ `code` **exclu** — immuable (référence stable exports/webhooks).
 */
export class UpdateCategoryRequest {
  @ApiPropertyOptional({
    description: 'Nouveau nom (1–100 chars).',
    minLength: CATEGORY_NAME_MIN,
    maxLength: CATEGORY_NAME_MAX,
  })
  @IsOptional()
  @IsString()
  @MinLength(CATEGORY_NAME_MIN)
  @MaxLength(CATEGORY_NAME_MAX)
  name?: string;

  /**
   * Nouvelle catégorie parente (`null` = promouvoir en racine). Le service rejette les cycles (422
   * `categories.cycle_detected`) et le self-parent (CHECK DB → 422).
   */
  @ApiPropertyOptional({
    type: String,
    description:
      'Nouvelle catégorie parente (`null` = promouvoir en racine). ' +
      'Le service rejette les cycles (422 `categories.cycle_detected`) ' +
      'et le self-parent (CHECK DB → 422).',
    format: 'uuid',
    nullable: true,
  })
  @IsOptional()
  @IsUUID()
  parentId?: string | null;

  /**
   * Nouvelle description (`null` pour effacer).
   */
  @ApiPropertyOptional({
    type: String,
    description: 'Nouvelle description (`null` pour effacer).',
    maxLength: CATEGORY_DESCRIPTION_MAX,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(CATEGORY_DESCRIPTION_MAX)
  description?: string | null;

  /**
   * Nouvelle image de couverture (`null` pour effacer).
   */
  @ApiPropertyOptional({
    type: String,
    description: 'Nouvelle image de couverture (`null` pour effacer).',
    format: 'uri',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @Matches(HTTPS_URL_REGEX)
  imageUrl?: string | null;

  /**
   * Nouvelle icône (`null` pour effacer).
   */
  @ApiPropertyOptional({
    type: String,
    description: 'Nouvelle icône (`null` pour effacer).',
    maxLength: CATEGORY_ICON_NAME_MAX,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(CATEGORY_ICON_NAME_MAX)
  iconName?: string | null;

  @ApiPropertyOptional({
    description: "Nouvel ordre d'affichage.",
    minimum: CATEGORY_SORT_ORDER_MIN,
    maximum: CATEGORY_SORT_ORDER_MAX,
  })
  @IsOptional()
  @IsInt()
  @Min(CATEGORY_SORT_ORDER_MIN)
  @Max(CATEGORY_SORT_ORDER_MAX)
  sortOrder?: number;

  @ApiPropertyOptional({
    description:
      '`false` = soft-disable (retirer des nouvelles sélections). ' +
      '`true` = réactiver.',
  })
  @IsOptional()
  @IsBooleanString()
  isActive?: string;
}

/**
 * Filtres OpenAPI de `GET /v1/marketplace/categories`.
 */
export class ListCategoriesQueryDto {
  @ApiPropertyOptional({
    description:
      'UUID de la catégorie parente. Accepter `?parentId=null` ou ' +
      '`?parentId=` (vide) pour les racines. Absent = toutes.',
    format: 'uuid',
    nullable: true,
  })
  @IsOptional()
  @IsUUID()
  parentId?: string;

  @ApiPropertyOptional({
    description:
      '`true` = actives seulement, `false` = désactivées, absent = toutes.',
    enum: ['true', 'false'],
  })
  @IsOptional()
  @IsBooleanString()
  isActive?: string;

  @ApiPropertyOptional({
    description: 'Recherche ILIKE sur `name` et `code` (1–100 chars).',
    minLength: 1,
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({
    description: 'Curseur opaque pour la page suivante.',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  cursor?: string;

  @ApiPropertyOptional({
    description: 'Nombre max de résultats par page.',
    minimum: 1,
    maximum: CATEGORIES_LIMIT_MAX,
    default: CATEGORIES_LIMIT_DEFAULT,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(CATEGORIES_LIMIT_MAX)
  limit?: number;
}

/**
 * Filtres OpenAPI de `GET /v1/marketplace/categories/tree`.
 */
export class GetCategoryTreeQueryDto {
  @ApiPropertyOptional({
    description:
      'Inclure les catégories désactivées (`is_active = false`). ' +
      'Défaut `false` (arbre actif uniquement).',
    enum: ['true', 'false'],
    default: 'false',
  })
  @IsOptional()
  @IsBooleanString()
  includeInactive?: string;

  @ApiPropertyOptional({
    description:
      'Profondeur maximale retournée (racines = niveau 1). Plafonné à ' +
      `10 pour éviter les payloads pathologiques.`,
    minimum: CATEGORY_TREE_DEPTH_MIN,
    maximum: CATEGORY_TREE_DEPTH_MAX,
    default: CATEGORY_TREE_DEPTH_DEFAULT,
    example: 5,
  })
  @IsOptional()
  @IsInt()
  @Min(CATEGORY_TREE_DEPTH_MIN)
  @Max(CATEGORY_TREE_DEPTH_MAX)
  maxDepth?: number;
}
