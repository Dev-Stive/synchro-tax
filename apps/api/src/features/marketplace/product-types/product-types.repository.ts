/**
 * Rôle : Dépôt SQL du **référentiel GLOBAL des types de produits**
 * (`product_types`, migration 0018). Seul point d'accès à cette table
 * depuis l'API.
 *
 * ⚠️ **Table PLATEFORME — PAS org-scoped** — partagée entre toutes les
 *    organisations. Aucune RLS `tenant_isolation` (pas de colonne
 *    `organization_id`). Le `TenantContext` est quand même requis pour
 *    le `TenantContextRunner` (accès pool), mais la policy
 *    `app_full_access` (migration 0021, section 2 — fallback) autorise
 *    la lecture universelle.
 *
 * ⚠️ **READ-ONLY — AUCUN endpoint d'écriture** — migration 0021 :
 *    `REVOKE INSERT, UPDATE, DELETE ON product_types FROM guc_app`.
 *    Aucun `create()`, `update()`, `softDisable()`, `delete()` exposé.
 *    Ajouts/modifications via migration SQL dédiée uniquement
 *    (`00XX_product_types_<slug>.sql`). Anti-régression testée dans la
 *    spec.
 *
 * ⚠️ **Endpoints `@Public()` — aucun guard** — les controllers de ce
 *    module sont `@Public()`. Le repo reçoit un `TenantContext` avec
 *    `userId: null, organizationIds: []` (posé par le controller).
 *    Aucune clause `WHERE organization_id` dans les requêtes — la
 *    table est globale.
 *
 * ⚠️ **Pagination simple `limit` + `offset` — PAS de keyset** — la
 *    table a 28 rows stables (seed migration 0018). Un cursor keyset
 *    serait overkill et fragile (les `code` sont immuables, le tri par
 *    `(sort_order, code)` est déterministe). Deux requêtes SQL
 *    exécutées en parallèle (`Promise.all`) :
 *      1. `SELECT COUNT(*)` pour le `total` (filtres appliqués, PAS de
 *         LIMIT/OFFSET).
 *      2. `SELECT … LIMIT/OFFSET` pour la page courante.
 *
 *    ⚠️ **`total` calculé séparément** — un `COUNT(*) OVER()` en
 *       window function retournerait 0 si la page est vide (OFFSET
 *       au-delà du total). Deux requêtes garantissent le bon `total`
 *       même quand `items` est vide.
 *
 * ⚠️ **Tri `(sort_order ASC, code ASC)`** — `sort_order` porte l'ordre
 *    éditorial (`0` = premier), `code` sert de tiebreaker stable et
 *    déterministe (les codes sont immuables). Pas de `created_at` dans
 *    le tri (les types sont seedés à la même date, le tri serait
 *    arbitraire).
 *
 * ⚠️ **Recherche `search` — ILIKE sur `label` ET `code`** — pas d'index
 *    trigram (28 rows), scan séquentiel < 1 ms. Le repo échappe `%` et
 *    `_` avant l'ILIKE (pattern injection).
 *
 * ⚠️ **`attribute_hints` — JSONB NOT NULL** — le driver `pg` parse
 *    automatiquement en `Record<string, ...>`. Pas de parsing manuel.
 *    Toujours un objet (jamais `null`, jamais scalaire) — le DEFAULT
 *    DB est `'{}'::jsonb` et le CHECK impose `jsonb_typeof = 'object'`.
 *
 * ⚠️ **`scope::text` casté** — enum PostgreSQL
 *    `product_type_scope` → string. Le driver renvoie déjà `string`,
 *    mais le cast explicite garantit le contrat de type
 *    (`ProductTypeScope` union).
 *
 * Dépend de :
 *   - `apps/api/src/database/sql-repository.ts` (`query`, `queryOne`)
 *   - `apps/api/src/database/tenant-context.ts` (`TenantContext`,
 *     `TenantContextRunner`)
 *   - `./product-types.dto.ts` (`ListProductTypesQuery`,
 *     `ProductAttributeValueType`, `ProductTypeScope`)
 *
 * Ressources DB touchées : `product_types` (SELECT uniquement).
 *
 * Migrations d'origine :
 *   - `0018_commerce_payroll` (create + seed 28 types)
 *   - `0021_rls_supabase_hardening` (REVOKE INSERT/UPDATE/DELETE)
 */

import { Injectable } from '@nestjs/common';

import { SqlRepository } from '../../../database/sql-repository';
import type { TenantContext } from '../../../database/tenant-context';
import { TenantContextRunner } from '../../../database/tenant-context';
import type {
  ListProductTypesQuery,
  ProductAttributeValueType,
  ProductTypeScope,
} from './product-types.dto';

// ══════════════════════════════════════════════════════════════════════════════
// TYPES
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Row typée de la table `product_types` — projection complète
 * (camelCase).
 *
 * ⚠️ **Pas de `organizationId`** — table globale (référentiel
 *    plateforme). Toutes les organisations voient les mêmes 28 rows.
 *
 * ⚠️ **`attributeHints` — objet JSONB** — le driver `pg` parse
 *    automatiquement. Toujours un objet (jamais null), mais peut être
 *    vide `{}`. La forme des valeurs est validée par Zod côté DTO
 *    (`ProductAttributeValueType`).
 *
 * ⚠️ **`scope` — enum PostgreSQL casté `::text`** — `ProductTypeScope`
 *    est une union TypeScript des 9 valeurs.
 */
export interface ProductTypeRow {
  code: string;
  label: string;
  scope: ProductTypeScope;
  iconName: string | null;
  attributeHints: Record<string, ProductAttributeValueType>;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
}

/**
 * Colonnes SELECT — centralisées. Casts `::text` sur l'enum `scope`
 * (défense en profondeur pour le typage TypeScript).
 */
const SELECT_COLUMNS = `
  code,
  label,
  scope::text      AS scope,
  icon_name        AS "iconName",
  attribute_hints  AS "attributeHints",
  is_active        AS "isActive",
  sort_order       AS "sortOrder",
  created_at       AS "createdAt"
`;

// ══════════════════════════════════════════════════════════════════════════════
// REPOSITORY
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Dépôt SQL de `product_types`.
 */
@Injectable()
export class ProductTypesRepository extends SqlRepository {
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LECTURE — LISTE PAGINÉE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Liste paginée des types de produits, avec filtres.
   *
   * ⚠️ **Deux requêtes en parallèle** (`Promise.all`) :
   *      1. `SELECT COUNT(*)` pour le `total` (indépendant de la
   *         pagination, uniquement filtré par `WHERE`).
   *      2. `SELECT … ORDER BY sort_order, code LIMIT/OFFSET` pour la
   *         page courante.
   *
   *    Le `total` reste correct même si la page courante est vide
   *    (OFFSET au-delà du nombre de rows) — un `COUNT(*) OVER()`
   *    retournerait 0 dans ce cas, ce qui serait trompeur.
   *
   * ⚠️ **Filtres dynamiques** — chaque clause est paramétrée
   *    (`$1`, `$2`, …), jamais interpolée. Les paramètres de filtre
   *    sont collectés dans `filterParams`, puis le `LIMIT` et l'`OFFSET`
   *    sont ajoutés APRÈS pour garantir la cohérence des `$n` :
   *      - `LIMIT $n` où `n = filterParams.length + 1`
   *      - `OFFSET $n` où `n = filterParams.length + 2`
   *
   * ⚠️ **`scope` casté `::product_type_scope`** — l'enum PostgreSQL
   *    nécessite un cast explicite pour le paramètre (sinon `text`
   *    → `enum` peut échouer sur certains drivers).
   *
   * ⚠️ **Escape `%` et `_` dans `search`** — un utilisateur qui tape
   *    `"shirt_50%"` ne doit pas faire un pattern match wildcard
   *    involontaire. `replace(/[%_]/g, '\\$&')` préfixe chaque `%` et
   *    `_` d'un `\` → ILIKE traite ça comme du texte littéral.
   *
   * @param ctx   Contexte tenant (valeurs non utilisées pour le
   *              filtrage — table globale — mais requis par le runner)
   * @param query Filtres + pagination (validés par
   *              `ListProductTypesQuerySchema`)
   * @returns `{ items, total }` — `total` = nombre de rows correspondant
   *          aux filtres (avant pagination)
   */
  async list(
    ctx: TenantContext,
    query: ListProductTypesQuery,
  ): Promise<{ items: ProductTypeRow[]; total: number }> {
    const filterWhere: string[] = [];
    const filterParams: unknown[] = [];

    const addFilter = (value: unknown): string => {
      filterParams.push(value);
      return `$${filterParams.length}`;
    };

    if (query.scope) {
      filterWhere.push(`scope = ${addFilter(query.scope)}::product_type_scope`);
    }
    if (query.isActive !== undefined) {
      filterWhere.push(`is_active = ${addFilter(query.isActive)}`);
    }
    if (query.search) {
      const pattern = `%${query.search.replace(/[%_]/g, '\\$&')}%`;
      const p = addFilter(pattern);
      filterWhere.push(
        `(label ILIKE ${p} ESCAPE '\\' OR code ILIKE ${p} ESCAPE '\\')`,
      );
    }

    const whereSql =
      filterWhere.length > 0 ? `WHERE ${filterWhere.join(' AND ')}` : '';
    const limitIndex = filterParams.length + 1;
    const offsetIndex = filterParams.length + 2;
    const paginatedParams = [...filterParams, query.limit, query.offset];

    const [countRow, rows] = await Promise.all([
      this.queryOne<{ total: string }>(
        ctx,
        `SELECT COUNT(*)::text AS total FROM product_types ${whereSql}`,
        filterParams,
      ),
      this.query<ProductTypeRow>(
        ctx,
        `SELECT ${SELECT_COLUMNS}
           FROM product_types
           ${whereSql}
           ORDER BY sort_order ASC, code ASC
           LIMIT $${limitIndex} OFFSET $${offsetIndex}`,
        paginatedParams,
      ),
    ]);

    return {
      items: rows,
      total: Number(countRow?.total ?? 0),
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LECTURE — DÉTAIL PAR CODE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Cherche un type de produit par son code (clé primaire).
   *
   * ⚠️ **`code` = PK** de `product_types`. Un code inconnu retourne
   *    `null` → le service traduit en **404 `product_types.not_found`**.
   *
   * ⚠️ **Inclut les types désactivés** — pas de filtre `is_active`
   *    ici. Un article historique peut référencer un type désactivé
   *    (via `catalog_items.product_type_code`), et le client peut
   *    vouloir afficher son `label` même s'il n'est plus proposé dans
   *    les nouvelles créations. Le caller décide s'il accepte un type
   *    inactif.
   *
   * @param ctx  Contexte tenant (valeurs non utilisées — table globale)
   * @param code Code snake_case du type (`tshirt`, `sneaker`, …)
   * @returns La row complète, ou `null` si code inconnu
   */
  async findByCode(
    ctx: TenantContext,
    code: string,
  ): Promise<ProductTypeRow | null> {
    return this.queryOne<ProductTypeRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS} FROM product_types WHERE code = $1`,
      [code],
    );
  }
}
