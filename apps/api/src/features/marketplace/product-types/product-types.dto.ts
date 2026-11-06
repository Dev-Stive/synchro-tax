/**
 * Rôle : Schémas Zod (source de vérité runtime) + classes class-validator
 * (documentation OpenAPI) du **référentiel GLOBAL des types de produits**
 * (`product_types`, migration 0018).
 *
 * ⚠️ **Table PLATEFORME — PAS org-scoped** — partagée entre toutes les
 *    organisations. Aucune RLS `tenant_isolation` : lecture universelle.
 *    Le seed initial (28 types) est chargé par la migration 0018.
 *
 * ⚠️ **READ-ONLY en HTTP — AUCUN endpoint d'écriture** :
 *    - `REVOKE INSERT, UPDATE, DELETE ON product_types FROM guc_app`
 *      (migration 0021).
 *    - Ajouts/retraits/modifications = **migration dédiée** (nouveau
 *      fichier `00XX_product_types_<ajout>.sql`), jamais via l'API.
 *    - Ce module expose donc UNIQUEMENT `GET /product-types` et
 *      `GET /product-types/:code`. Pas de `POST`, `PATCH`, `DELETE`.
 *
 * ⚠️ **Endpoints `@Public()`** — aucune session requise. Utiles :
 *    1. **Formulaire de création d'article** — le frontend admin
 *       propose les 28 types disponibles pour pré-remplir
 *       `attribute_hints`.
 *    2. **Formulaire de suggestion IA** (`POST /suggestions`) — le
 *       client peut pré-sélectionner un type avant l'appel, ou
 *       post-traiter la réponse IA avec la liste des types valides.
 *    3. **Vitrine publique** — filtrage par type sur la marketplace
 *       (`?productTypeCode=tshirt`).
 *
 * ⚠️ **`attribute_hints` — aide UX, PAS un contrat fort** — chaque type
 *    embarque une map `{ attributeCode: valueType }` utilisée par le
 *    frontend pour construire dynamiquement le formulaire initial quand
 *    l'utilisateur sélectionne ce type. Ex. pour `tshirt` :
 *    ```json
 *    { "size": "select", "color": "color" }
 *    ```
 *    Cela signifie : « suggère un champ `size` (type `select`) et un
 *    champ `color` (type `color`) ». L'organisation peut :
 *    - **ignorer** ces hints et définir ses propres attributs via
 *      `product_attribute_definitions`,
 *    - **override** en changeant les `valueType` ou en ajoutant des
 *      attributs supplémentaires.
 *
 *    Les `attributeCode` référencés dans `attribute_hints` DOIVENT
 *    correspondre à des `code` de `product_attribute_definitions` créées
 *    par l'org — sinon les hints sont sans effet (l'org doit d'abord
 *    créer la définition).
 *
 * ⚠️ **`scope` — 9 valeurs métier (enum DB `product_type_scope`)** :
 *    `fashion`, `footwear`, `electronics`, `food`, `home`, `beauty`,
 *    `service`, `digital`, `other`. Utilisé pour :
 *    - filtrage UI (`?scope=fashion` → t-shirts, robes, pantalons…),
 *    - catégorisation de la marketplace publique (sections par domaine),
 *    - analytics (répartition des articles par domaine).
 *
 * ⚠️ **Pas de pagination cursored** — la table a **28 rows stables**
 *    (seed migration 0018). `limit` + `offset` suffisent (pagination
 *    simple). Un keyset (`cursor`) serait overkill et fragile (les
 *    `code` sont immuables, un tri par `sort_order` + `code` est
 *    déterministe).
 *
 * ⚠️ **Ajouter un type en V2 — procédure** :
 *    1. Créer une migration `00XX_product_types_<slug>.sql` :
 *       ```sql
 *       INSERT INTO product_types (code, label, scope, attribute_hints)
 *       VALUES ('<code>', '<label>', '<scope>', '{...}')
 *       ON CONFLICT (code) DO NOTHING;
 *       ```
 *    2. Mettre à jour cette JSDoc + `PRODUCT_TYPE_SCOPES` si un nouveau
 *       `scope` est nécessaire (rare).
 *    3. **Ne jamais** supprimer un type existant — les articles qui le
 *       référencent auraient un `product_type_code` orphelin. Utiliser
 *       `is_active = false` (soft-disable) à la place.
 *
 * ⚠️ **`label` vs `name`** — la colonne s'appelle `label` (pas `name`)
 *    en DB. Ne pas confondre avec `product_attribute_definitions.name`
 *    (définitions d'attributs, org-scoped). Un `product_type` a un
 *    `label` court (`"T-shirt"`), une `attribute_definition` a un
 *    `name` (`"Couleur"`).
 *
 * ⚠️ **`iconName` — bibliothèque frontend** — référence une icône de la
 *    bibliothèque utilisée côté web (`lucide-react`). Pas de validation
 *    serveur (le frontend fallback sur `shirt` si la clé est inconnue).
 *    Max 60 chars (CHECK DB).
 *
 * Dépend de :
 *   - `zod` (validation runtime — source de vérité)
 *   - `@nestjs/swagger` (ApiProperty / ApiPropertyOptional — OpenAPI)
 *   - `class-validator` (validation déclarative OpenAPI uniquement)
 *
 * Ressources DB touchées : AUCUNE (ce fichier ne fait pas de SQL).
 *
 * Migrations d'origine :
 *   - `0018_commerce_payroll` (create + seed 28 types)
 *   - `0021_rls_supabase_hardening` (REVOKE INSERT/UPDATE/DELETE)
 */

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBooleanString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { z } from 'zod';

// ════════════════════════════════════════════════════════════════════════════
// CONSTANTES CANONIQUES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Enum PostgreSQL `product_type_scope` (migration 0018) — catégorisation
 * métier large d'un type de produit.
 *
 * - `fashion`     — mode (t-shirts, robes, pantalons, vestes)
 * - `footwear`    — chaussures (baskets, sandales, bottes)
 * - `electronics` — électronique (téléphones, ordinateurs, casques)
 * - `food`        — alimentation (légumes, fruits, viandes, pains)
 * - `home`        — maison (meubles, ustensiles)
 * - `beauty`      — cosmétiques (crèmes, parfums)
 * - `service`     — prestations (heures, forfaits, journalier)
 * - `digital`     — biens numériques (fichiers, abonnements)
 * - `other`       — divers (fourre-tout)
 */
export const PRODUCT_TYPE_SCOPES = [
  'fashion',
  'footwear',
  'electronics',
  'food',
  'home',
  'beauty',
  'service',
  'digital',
  'other',
] as const;
export type ProductTypeScope = (typeof PRODUCT_TYPE_SCOPES)[number];

/**
 * Labels français des scopes — utilisés par le frontend pour les
 * dropdowns et les sections de la marketplace publique. **Ne pas**
 * confondre avec `product_types.label` (nom du type, ex. `"T-shirt"`).
 *
 * Exporté pour éviter la duplication côté web (`apps/web/...`) — le
 * frontend peut importer cette constante depuis `@guc/contracts` (à
 * exposer V2) ou la répliquer. Une désynchronisation serait cosmétique
 * mais à éviter.
 */
export const PRODUCT_TYPE_SCOPE_LABELS: Readonly<
  Record<ProductTypeScope, string>
> = {
  fashion: 'Mode',
  footwear: 'Chaussures',
  electronics: 'Électronique',
  food: 'Alimentation',
  home: 'Maison',
  beauty: 'Beauté',
  service: 'Services',
  digital: 'Numérique',
  other: 'Autres',
} as const;

/**
 * Types de valeur acceptés dans `attribute_hints` — miroir de l'enum
 * PostgreSQL `product_attribute_value_type`. Utilisé par le frontend
 * pour construire le bon widget de formulaire :
 *   - `text`        → input texte
 *   - `number`      → input numérique
 *   - `color`       → color picker (hex)
 *   - `select`      → dropdown mono-choix
 *   - `multiselect` → multi-checkboxes
 *   - `boolean`     → switch on/off
 */
export const PRODUCT_ATTRIBUTE_VALUE_TYPES = [
  'text',
  'number',
  'color',
  'select',
  'multiselect',
  'boolean',
] as const;
export type ProductAttributeValueType =
  (typeof PRODUCT_ATTRIBUTE_VALUE_TYPES)[number];

/**
 * Regex `code` d'un type de produit — alignée sur
 * `product_types_code_check` (`^[a-z][a-z0-9_]{1,40}$`).
 *
 * ⚠️ **Commence par une lettre** (comme `product_attribute_definitions.code`)
 *    — utilisé comme clé dans `catalog_items.product_type_code` (FK) et
 *    dans les payloads JSON de la marketplace. Un code commençant par un
 *    chiffre serait confus.
 *
 * ⚠️ **Snake_case minuscule** — pas de tiret (contrairement au slug
 *    d'article ou d'organisation). Les codes sont des **identifiants
 *    programmatiques** (référencés en SQL, dans les webhooks, dans les
 *    règles d'automatisation), pas des URL.
 *
 * @example
 *   'tshirt'          ✓
 *   'sneaker'         ✓
 *   'service_hour'    ✓
 *   'Tshirt'          ✗ (majuscule)
 *   'tshirt-blanc'    ✗ (tiret)
 *   '2tshirt'         ✗ (commence par un chiffre)
 */
export const PRODUCT_TYPE_CODE_REGEX = /^[a-z][a-z0-9_]{1,40}$/;
export const PRODUCT_TYPE_CODE_MAX = 40;

/**
 * Bornes du `label` — alignées sur `product_types_label_check`
 * (`char_length(btrim(label)) BETWEEN 1 AND 60`).
 *
 * ⚠️ 60 chars max (cohérent avec `attribute_definitions.name`).
 */
export const PRODUCT_TYPE_LABEL_MIN = 1;
export const PRODUCT_TYPE_LABEL_MAX = 60;

/**
 * Longueur max de `iconName` — alignée sur
 * `product_types_icon_name_check` (`icon_name IS NULL OR
 * char_length(icon_name) <= 60`).
 */
export const PRODUCT_TYPE_ICON_NAME_MAX = 60;

/**
 * Bornes de `sortOrder` — smallint PostgreSQL (`-32768..32767`), mais
 * l'API restreint à `0..32767` (choix UX : ordre d'affichage positif,
 * plus petit = plus haut).
 */
export const PRODUCT_TYPE_SORT_ORDER_MIN = 0;
export const PRODUCT_TYPE_SORT_ORDER_MAX = 32767;

/**
 * Taille max de `attribute_hints` en JSONB — alignée sur
 * `product_types_attribute_hints_check`
 * (`pg_column_size(attribute_hints) <= 2048`).
 *
 * ⚠️ **Vérifiée par Zod** via `.refine()` (approximation via
 *    `JSON.stringify(...).length`).
 */
export const PRODUCT_TYPE_ATTRIBUTE_HINTS_MAX_BYTES = 2048;

/**
 * Nombre max de clés dans `attribute_hints` — garde-fou Zod (une map de
 * 50+ attributs n'a pas de sens pour un type de produit générique). Pas
 * de contrainte DB mais protection applicative.
 */
export const PRODUCT_TYPE_ATTRIBUTE_HINTS_MAX_KEYS = 50;

/**
 * Plafonds de pagination — alignés sur les autres modules marketplace.
 * La table ayant 28 rows stables, `limit` plafonne bas et `offset` est
 * utilisé (pas de keyset).
 */
export const PRODUCT_TYPES_LIMIT_MAX = 100;
export const PRODUCT_TYPES_LIMIT_DEFAULT = 50;

// ════════════════════════════════════════════════════════════════════════════
// SCHEMA ZOD RÉUTILISABLE — `attribute_hints`
// ════════════════════════════════════════════════════════════════════════════

/**
 * Schéma Zod d'un objet `attribute_hints` — map `{ attributeCode: valueType }`.
 *
 * ⚠️ Validation :
 *    - objet (pas array, pas primitive),
 *    - max 50 clés,
 *    - chaque clé respecte le regex de code d'attribut
 *      (`^[a-z][a-z0-9_]{1,40}$`),
 *    - chaque valeur ∈ `PRODUCT_ATTRIBUTE_VALUE_TYPES`,
 *    - taille totale JSON ≤ 2048 octets (approximation par
 *      `JSON.stringify().length`).
 *
 * ⚠️ **Aucune vérification sémantique** — le schéma ne sait pas si les
 *    `attributeCode` référencés existent en DB (dépend de l'org). C'est
 *    un **hint UX**, pas un contrat. Le frontend affiche un warning si
 *    un hint ne correspond à aucune définition active.
 */
const AttributeHintsSchema = z
  .record(
    z
      .string()
      .regex(
        /^[a-z][a-z0-9_]{1,40}$/,
        "Code d'attribut snake_case commençant par une lettre",
      ),
    z.enum(PRODUCT_ATTRIBUTE_VALUE_TYPES),
  )
  .refine(
    (obj) => Object.keys(obj).length <= PRODUCT_TYPE_ATTRIBUTE_HINTS_MAX_KEYS,
    `Maximum ${PRODUCT_TYPE_ATTRIBUTE_HINTS_MAX_KEYS} hints`,
  )
  .refine(
    (obj) =>
      JSON.stringify(obj).length <= PRODUCT_TYPE_ATTRIBUTE_HINTS_MAX_BYTES,
    `Hints trop volumineux (max ${PRODUCT_TYPE_ATTRIBUTE_HINTS_MAX_BYTES} octets)`,
  );

// ════════════════════════════════════════════════════════════════════════════
// SCHÉMAS ZOD — QUERY
// ════════════════════════════════════════════════════════════════════════════

/**
 * Filtres de `GET /v1/marketplace/product-types` — liste paginée du
 * référentiel global.
 *
 * ⚠️ **Pagination simple `limit` + `offset`** — la table a 28 rows
 *    stables. Un cursor keyset serait overkill.
 *
 * ⚠️ **`isActive` défaut = `true` (côté service)** — par défaut, seuls
 *    les types actifs sont proposés (les types désactivés sont retirés
 *    progressivement lors d'une migration V2). Le client peut passer
 *    `?isActive=false` pour lister les désactivés (admin uniquement,
 *    usage rare).
 */
export const ListProductTypesQuerySchema = z
  .object({
    /** Filtrer par scope métier (`fashion`, `food`, etc.). */
    scope: z.enum(PRODUCT_TYPE_SCOPES).optional(),

    /**
     * Filtrer par état. `true` = actifs seulement, `false` = désactivés,
     * absent = tous (le service applique `true` par défaut).
     */
    isActive: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .transform((v) => v === true || v === 'true')
      .optional(),

    /**
     * Recherche ILIKE sur `label` et `code` — 1–100 chars.
     *
     * ⚠️ Pas d'index trigram (28 rows) — scan séquentiel < 1 ms.
     */
    search: z.string().trim().min(1).max(100).optional(),

    /** Nombre max de résultats par page (1–100). */
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(PRODUCT_TYPES_LIMIT_MAX)
      .default(PRODUCT_TYPES_LIMIT_DEFAULT),

    /**
     * Décalage pour la pagination simple (`offset`).
     *
     * ⚠️ **Pas de cursor** — la table est stable (seed migration),
     *    `offset` est déterministe. Pas de risque de "sauter" une ligne
     *    comme avec `cursor` sous mutations concurrentes (impossible
     *    ici : read-only).
     */
    offset: z.coerce.number().int().min(0).default(0),
  })
  .strict();

export type ListProductTypesQuery = z.infer<typeof ListProductTypesQuerySchema>;

/**
 * Paramètre de path de `GET /v1/marketplace/product-types/:code` —
 * récupération d'un type par son code.
 *
 * ⚠️ **`code` = clé primaire** de `product_types`. Un code inconnu
 *    retourne 404 `product_types.not_found`.
 */
export const GetProductTypeByCodeParamSchema = z
  .object({
    /** Code snake_case du type (`tshirt`, `sneaker`, etc.). */
    code: z
      .string()
      .trim()
      .regex(PRODUCT_TYPE_CODE_REGEX, 'Code snake_case attendu')
      .max(PRODUCT_TYPE_CODE_MAX),
  })
  .strict();

export type GetProductTypeByCodeParam = z.infer<
  typeof GetProductTypeByCodeParamSchema
>;

// ════════════════════════════════════════════════════════════════════════════
// CLASSES OPENAPI — RÉPONSES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Un type de produit — ligne complète de `product_types`.
 *
 * ⚠️ **Table globale** — pas de `organizationId` (référentiel partagé).
 */
export class ProductTypeResponse {
  @ApiProperty({
    description:
      'Code snake_case unique (clé primaire). Utilisé comme FK dans ' +
      '`catalog_items.product_type_code` et comme clé dans les ' +
      'payloads de webhooks.',
    pattern: PRODUCT_TYPE_CODE_REGEX.source,
    maxLength: PRODUCT_TYPE_CODE_MAX,
    example: 'tshirt',
  })
  code!: string;

  @ApiProperty({
    description:
      'Libellé affiché (1–60 chars, français). Le frontend peut ' +
      "traduire côté client si d'autres langues sont nécessaires " +
      '(V2 — table `product_type_translations`).',
    minLength: PRODUCT_TYPE_LABEL_MIN,
    maxLength: PRODUCT_TYPE_LABEL_MAX,
    example: 'T-shirt',
  })
  label!: string;

  @ApiProperty({
    description:
      'Catégorisation métier large. Utilisée pour filtrer et grouper ' +
      'dans la marketplace publique.',
    enum: PRODUCT_TYPE_SCOPES,
    example: 'fashion',
  })
  scope!: ProductTypeScope;

  /**
   * Nom d'icône (bibliothèque frontend `lucide-react`). Max 60 chars. `null` = pas d'icône spécifique
   * (le frontend utilise une icône par défaut du scope).
   */
  @ApiPropertyOptional({
    type: String,
    description:
      "Nom d'icône (bibliothèque frontend `lucide-react`). Max 60 " +
      "chars. `null` = pas d'icône spécifique (le frontend utilise " +
      'une icône par défaut du scope).',
    nullable: true,
    maxLength: PRODUCT_TYPE_ICON_NAME_MAX,
    example: 'shirt',
  })
  iconName!: string | null;

  @ApiProperty({
    description:
      "Indices d'attributs suggérés pour ce type — map " +
      '`{ attributeCode: valueType }`. Aide UX : le frontend ' +
      'construit le formulaire initial à partir de ces hints. ' +
      "L'organisation peut ignorer/override via ses propres " +
      '`product_attribute_definitions`.',
    type: Object,
    additionalProperties: {
      type: 'string',
      enum: PRODUCT_ATTRIBUTE_VALUE_TYPES as any,
    },
    example: { size: 'select', color: 'color' },
  })
  attributeHints!: Record<string, ProductAttributeValueType>;

  @ApiProperty({
    description:
      'Type actif — proposé dans les formulaires de sélection. Un type ' +
      "désactivé n'apparaît plus dans `GET /product-types` par " +
      'défaut mais reste résolu si un article historique le ' +
      'référence.',
    example: true,
  })
  isActive!: boolean;

  @ApiProperty({
    description:
      "Ordre d'affichage au sein d'une liste (petites valeurs d'abord, " +
      'plage 0..32767).',
    minimum: PRODUCT_TYPE_SORT_ORDER_MIN,
    maximum: PRODUCT_TYPE_SORT_ORDER_MAX,
    example: 10,
  })
  sortOrder!: number;

  @ApiProperty({
    description: 'Date et heure de création (UTC).',
    format: 'date-time',
    example: '2026-01-15T08:00:00.000Z',
  })
  createdAt!: string;
}

/**
 * Réponse paginée de `GET /v1/marketplace/product-types`.
 *
 * ⚠️ **Pagination simple** — `total` + `limit` + `offset` (pas de
 *    cursor). Cohérent avec la petite taille de la table (28 rows).
 */
export class ListProductTypesResponseDto {
  @ApiProperty({
    description: 'Liste des types de produits de la page courante.',
    type: [ProductTypeResponse],
  })
  items!: ProductTypeResponse[];

  @ApiProperty({
    description:
      'Nombre total de types correspondant aux filtres (sans pagination). ' +
      "Utile pour afficher « 28 types » dans l'UI.",
    example: 28,
  })
  total!: number;

  @ApiProperty({
    description: 'Nombre max de résultats par page (echo de la requête).',
    example: PRODUCT_TYPES_LIMIT_DEFAULT,
  })
  limit!: number;

  @ApiProperty({
    description: 'Décalage de la page courante (echo de la requête).',
    example: 0,
  })
  offset!: number;
}

// ════════════════════════════════════════════════════════════════════════════
// CLASSES OPENAPI — QUERY DTO
// ════════════════════════════════════════════════════════════════════════════

/**
 * Filtres OpenAPI de `GET /v1/marketplace/product-types`.
 */
export class ListProductTypesQueryDto {
  @ApiPropertyOptional({
    description: 'Filtrer par scope métier.',
    enum: PRODUCT_TYPE_SCOPES,
    example: 'fashion',
  })
  @IsOptional()
  @IsIn(PRODUCT_TYPE_SCOPES)
  scope?: ProductTypeScope;

  @ApiPropertyOptional({
    description:
      '`true` = actifs seulement, `false` = désactivés seulement, ' +
      'absent = tous (le service applique `true` par défaut).',
    enum: ['true', 'false'],
  })
  @IsOptional()
  @IsBooleanString()
  isActive?: string;

  @ApiPropertyOptional({
    description: 'Recherche ILIKE sur `label` et `code` (1–100 chars).',
    minLength: 1,
    maxLength: 100,
    example: 'shirt',
  })
  @IsOptional()
  @IsString()
  @Matches(/^.{1,100}$/s)
  search?: string;

  @ApiPropertyOptional({
    description: 'Nombre max de résultats par page (1–100).',
    minimum: 1,
    maximum: PRODUCT_TYPES_LIMIT_MAX,
    default: PRODUCT_TYPES_LIMIT_DEFAULT,
    example: 50,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(PRODUCT_TYPES_LIMIT_MAX)
  limit?: number;

  @ApiPropertyOptional({
    description:
      'Décalage pour la pagination simple (`offset`). Pas de cursor — ' +
      'table stable de 28 rows.',
    minimum: 0,
    default: 0,
    example: 0,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  offset?: number;
}

/**
 * Paramètre de path OpenAPI de
 * `GET /v1/marketplace/product-types/:code`.
 *
 * ⚠️ Pas de body, pas de query — le `code` est dans l'URL. Ce DTO
 *    documente uniquement le paramètre pour Swagger.
 */
export class GetProductTypeByCodeParamDto {
  @ApiProperty({
    description:
      'Code snake_case du type de produit (`tshirt`, `sneaker`, ' +
      '`service_hour`, etc.). Un code inconnu retourne 404 ' +
      '`product_types.not_found`.',
    pattern: PRODUCT_TYPE_CODE_REGEX.source,
    maxLength: PRODUCT_TYPE_CODE_MAX,
    example: 'tshirt',
  })
  code!: string;
}
