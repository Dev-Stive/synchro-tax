/**
 * Rôle : Service **HTTP-facing** du référentiel **GLOBAL des types de
 * produits**. Mappe `ProductTypeRow → ProductTypeResponse`, 404
 * uniformes, applique le **default `isActive = true`** côté service
 * (le DTO laisse `isActive` optionnel).
 *
 * ⚠️ **Table PLATEFORME — PAS org-scoped** — partagée entre toutes les
 *    organisations. Aucune RLS `tenant_isolation`. Le repo reçoit un
 *    `TenantContext` (requis par le runner), mais ses valeurs
 *    (`userId`, `organizationIds`) ne filtrent rien — la policy
 *    `app_full_access` (migration 0021) autorise la lecture universelle.
 *
 * ⚠️ **Service READ-ONLY** — aucun `create` / `update` / `delete` /
 *    `softDisable`. `REVOKE INSERT, UPDATE, DELETE ON product_types
 *    FROM guc_app` (migration 0021). Ajouts/modifications via migration
 *    SQL dédiée (`00XX_product_types_<slug>.sql`), jamais via l'API.
 *    Anti-régression testée dans la spec.
 *
 * ⚠️ **`TenantContext` (PAS `RequestContext`)** — endpoints `@Public()`,
 *    pas de session. Le controller passe `{ userId: null,
 *    organizationIds: [] }`. Pas de `requireOrgId` : aucun
 *    `organizationId` à vérifier (table globale).
 *
 * ⚠️ **`isActive` default appliqué ICI** — le DTO `ListProductTypesQuery`
 *    laisse `isActive` optionnel (`.optional()`). Le service convertit
 *    `undefined → true` avant l'appel au repo :
 *      - absent → **`true`** (actifs seulement — comportement attendu
 *        par le frontend : ne pas proposer les types désactivés dans
 *        les formulaires de création).
 *      - `true` explicite → **`true`** (idem).
 *      - `false` explicite → **`false`** (admin qui veut voir les
 *        désactivés — usage rare).
 *
 *    ⚠️ **Pourquoi pas Zod `.default(true)` ?** — un default Zod
 *    s'appliquerait aussi à `?isActive=` (chaîne vide) et au cas où le
 *    client envoie une valeur falsy sans intention de filtrer. Le
 *    service décide explicitement : `undefined → true`, mais une
 *    valeur explicite est respectée telle quelle (y compris `false`).
 *
 * ⚠️ **Pagination simple `limit` + `offset`** — la table a **28 rows
 *    stables** (seed migration 0018). Pas de cursor keyset : le tri
 *    `(sort_order ASC, code ASC)` est déterministe (code immuable), et
 *    l'offset est fiable (table read-only, pas de mutation concurrente).
 *
 *    ⚠️ **`total` retourné par le repo** — `Promise.all` dans le repo
 *    calcule `COUNT(*)` (sans LIMIT/OFFSET) en parallèle du SELECT
 *    paginé. Le service passe `total` tel quel au DTO (avec `limit` et
 *    `offset` en echo pour que le client sache où il en est).
 *
 * ⚠️ **`findByCode` — inclut les types désactivés** — le repo ne
 *    filtre PAS sur `is_active` (`WHERE code = $1` seul). Un article
 *    historique peut référencer un type désactivé via
 *    `catalog_items.product_type_code` ; le client veut afficher son
 *    `label` même s'il n'est plus proposé dans les nouvelles créations.
 *    Le 404 n'arrive QUE si le code est totalement inconnu (jamais
 *    seedé ou supprimé par migration).
 *
 * ⚠️ **`attribute_hints` — passthrough** — objet JSONB parsé
 *    automatiquement par le driver `pg` (`Record<string,
 *    ProductAttributeValueType>`). Le service ne valide PAS sa forme
 *    sémantique (les clés peuvent ne correspondre à aucune
 *    `product_attribute_definitions` de l'org — c'est un **hint UX**,
 *    pas un contrat).
 *
 * ⚠️ **Codes d'erreur stables** (RFC 7807-like) :
 *    - `product_types.not_found` (404) — `findByCode` avec un code
 *      inconnu.
 *
 * ⚠️ **Pas de vérification user actif** — endpoints `@Public()`, pas de
 *    session. Le service fait confiance au `@Public()` du controller.
 *
 * ⚠️ **Pas d'audit `audit_events` ici** — endpoints purement lecture,
 *    aucun write. Aucun audit à écrire.
 *
 * ⚠️ **Pas de use-case** — orchestration triviale (2 méthodes read-only,
 *    un default à appliquer, un 404 à mapper). Un use-case serait du
 *    bruit.
 *
 * ⚠️ **Pas de pré-check / pas de double-check** — les 2 méthodes font
 *    exactement 1 SELECT (repo `list` fait 2 SELECT en parallèle pour
 *    COUNT + rows, mais c'est un détail du repo). Aucun cycle de
 *    diagnostic, aucune opération transactionnelle.
 *
 * Dépend de :
 *   - `./product-types.repository.ts` (`ProductTypesRepository`,
 *     `ProductTypeRow`)
 *   - `./product-types.dto.ts` (`ListProductTypesQuery`,
 *     `ListProductTypesResponseDto`, `ProductTypeResponse`)
 *   - `../../../database/tenant-context.ts` (`TenantContext`)
 *
 * Ressources DB touchées : `product_types` (via repo).
 *
 * Migrations d'origine :
 *   - `0018_commerce_payroll` (create + seed 28 types)
 *   - `0021_rls_supabase_hardening` (REVOKE INSERT/UPDATE/DELETE)
 */

import { Injectable, Logger, NotFoundException } from '@nestjs/common';

import type { TenantContext } from '../../../database/tenant-context';
import type {
  ListProductTypesQuery,
  ListProductTypesResponseDto,
  ProductTypeResponse,
} from './product-types.dto';
import {
  ProductTypesRepository,
  type ProductTypeRow,
} from './product-types.repository';

@Injectable()
export class ProductTypesService {
  private readonly logger = new Logger(ProductTypesService.name);

  /**
   * @param repo Dépôt SQL de `product_types` (read-only). Seul
   *             collaborateur du service.
   */
  constructor(private readonly repo: ProductTypesRepository) {}

  // ══════════════════════════════════════════════════════════════════════════
  // LECTURE — LISTE PAGINÉE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Liste paginée des types de produits (référentiel global).
   *
   * ⚠️ **`isActive` default appliqué ICI** — `undefined → true` avant
   *    l'appel au repo. Voir JSDoc en tête de fichier pour la
   *    justification (comportement attendu par le frontend).
   *
   * ⚠️ **Retour `{ items, total, limit, offset }`** — pas de
   *    `nextCursor` (pagination simple). `limit` et `offset` sont
   *    renvoyés en **echo** pour que le client sache où il en est dans
   *    la pagination (`total`, `limit`, `offset` → nombre de pages).
   *
   * ⚠️ **Aucun throw** — une liste vide (`[]`, `total = 0`) est un
   *    résultat valide.
   *
   * ⚠️ **Pas de `requireOrgId`** — table globale. Le `TenantContext`
   *    est passé au repo tel quel (requis par le `TenantContextRunner`),
   *    mais ses valeurs ne filtrent rien (pas de RLS tenant).
   *
   * @param ctx   Contexte tenant (`{ userId: null, organizationIds: [] }`
   *              posé par le controller `@Public()`)
   * @param query Filtres + pagination (validés par
   *              `ListProductTypesQuerySchema`)
   * @returns `{ items, total, limit, offset }`
   */
  async list(
    ctx: TenantContext,
    query: ListProductTypesQuery,
  ): Promise<ListProductTypesResponseDto> {
    // Default applicatif : `undefined → true`. Une valeur explicite
    // (`true` ou `false`) est respectée telle quelle.
    const effectiveQuery: ListProductTypesQuery = {
      ...query,
      isActive: query.isActive === undefined ? true : query.isActive,
    };

    const { items, total } = await this.repo.list(ctx, effectiveQuery);

    return {
      items: items.map(toResponse),
      total,
      limit: query.limit,
      offset: query.offset,
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LECTURE — DÉTAIL PAR CODE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Charge un type de produit par son code (clé primaire).
   *
   * ⚠️ **Inclut les types désactivés** — le repo ne filtre PAS sur
   *    `is_active`. Un article historique peut référencer un type
   *    désactivé via `catalog_items.product_type_code` ; le client
   *    veut pouvoir afficher son `label` même s'il n'est plus proposé
   *    dans les nouvelles créations. Le 404 n'arrive QUE si le code
   *    est totalement inconnu.
   *
   * ⚠️ **Pas de `requireOrgId`** — table globale (référentiel
   *    plateforme).
   *
   * @param ctx  Contexte tenant (`{ userId: null, organizationIds: [] }`)
   * @param code Code snake_case du type (`tshirt`, `sneaker`, etc.)
   * @returns Le DTO complet
   *
   * @throws NotFoundException (404, `product_types.not_found`) si le
   *         code est inconnu
   */
  async findByCode(
    ctx: TenantContext,
    code: string,
  ): Promise<ProductTypeResponse> {
    const row = await this.repo.findByCode(ctx, code);
    if (!row) throw notFoundProductType(code);
    return toResponse(row);
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS INTERNES (fonctions pures, testables indépendamment)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * `NotFoundException` uniforme pour les types de produits introuvables.
 *
 * ⚠️ **Code stable `product_types.not_found`** — utilisé par le
 *    frontend pour distinguer les 404 métier des 404 infra.
 */
function notFoundProductType(code: string): NotFoundException {
  return new NotFoundException({
    type: 'https://guc.cm/errors/not-found',
    title: 'Type de produit introuvable',
    status: 404,
    detail:
      `Aucun type de produit avec le code "${code}" (référentiel ` +
      `global). Vérifiez que le code est bien seedé (migration 0018).`,
    code: 'product_types.not_found',
  });
}

/**
 * Mapper `ProductTypeRow → ProductTypeResponse`.
 *
 * ⚠️ **8 champs mappés** — correspondance exacte avec le DTO
 *    `ProductTypeResponse`. Pas de `organizationId` (table globale).
 *
 * ⚠️ **Date convertie en ISO string** (`toISOString()`). `pg`
 *    retourne des `Date` JS pour `timestamptz`.
 *
 * ⚠️ **`attributeHints` passthrough** — objet JSONB déjà parsé par
 *    `pg`. Pas de transformation, pas de validation sémantique (hint
 *    UX uniquement).
 *
 * ⚠️ **`scope` passthrough** — string castée `::text` par le repo
 *    (enum PostgreSQL → string). La validation que la valeur est dans
 *    l'union `ProductTypeScope` est faite par Zod côté DTO (à la
 *    lecture), pas par le service (à l'écriture — read-only).
 */
function toResponse(row: ProductTypeRow): ProductTypeResponse {
  return {
    code: row.code,
    label: row.label,
    scope: row.scope,
    iconName: row.iconName,
    attributeHints: row.attributeHints,
    isActive: row.isActive,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt.toISOString(),
  };
}
