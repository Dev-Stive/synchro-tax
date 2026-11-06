/**
 * Rôle : Contrôleur HTTP du **référentiel GLOBAL des types de produits**
 * (marketplace). **2 endpoints READ-ONLY** sous
 * `/v1/marketplace/product-types/*` (préfixe `v1` posé par `main.ts`) :
 *
 *    | Verbe | Route                                              | Méthode service  | Auth         | Code HTTP |
 *    |---|---|---|---|---|
 *    | `GET`   | `/v1/marketplace/product-types`                   | `list`           | `@Public()`  | 200       |
 *    | `GET`   | `/v1/marketplace/product-types/:code`             | `findByCode`     | `@Public()`  | 200       |
 *
 * ⚠️ **Table PLATEFORME GLOBALE — PAS org-scoped** — `product_types`
 *    est un référentiel seedé (migration `0018_commerce_payroll`, 28
 *    rows stables). **Aucune RLS tenant.** Les endpoints sont
 *    `@Public()` — aucune session requise, aucune permission. Un
 *    visiteur anonyme (formulaire de recherche, preview marketplace)
 *    peut lister les types disponibles pour construire ses filtres.
 *
 * ⚠️ **Service READ-ONLY** — `REVOKE INSERT, UPDATE, DELETE ON
 *    product_types FROM guc_app` (migration 0021). Aucun endpoint
 *    `POST` / `PATCH` / `DELETE`. Les ajouts/modifications passent
 *    EXCLUSIVEMENT par migration SQL dédiée
 *    (`00XX_product_types_<slug>.sql`). Anti-régression testée dans
 *    la spec (le controller n'expose pas d'écriture).
 *
 * ⚠️ **Pas de `@RequirePermission`** — table globale, endpoints
 *    publics. Un `@RequirePermission` sur un `@Public()` serait
 *    incohérent (aucun `membershipId` en session → guard no-op →
 *    sécurité fantôme). Les tests anti-régression vérifient qu'aucune
 *    méthode n'a de `@RequirePermission`.
 *
 * ⚠️ **Pas de `ParseUUIDPipe` sur `:code`** — `code` est un identifiant
 *    lisible (`tshirt`, `sneaker`, `sac-a-main`) en snake_case,
 *    **PAS un UUID**. Le service retourne 404 uniforme
 *    `product_types.not_found` si le code est inconnu. Pas de
 *    validation regex en amont (le repo utilise des requêtes
 *    paramétrées — pas d'injection possible).
 *
 * ⚠️ **Pas de `TenantContext` explicite au controller** — la méthode
 *    service accepte `TenantContext` mais le controller lui passe
 *    `RequestContext` (structural subset). Compatible sans cast : le
 *    `RequestContext` posé par `@CurrentContext()` a les champs
 *    `userId: string | null` + `organizationIds: string[]` attendus
 *    par `TenantContext`. Un `toTenantCtx` explicite serait du bruit
 *    (aucune propriété `organizationId` singulière à retirer dans le
 *    cas présent — la table est globale, la valeur est ignorée).
 *
 * ⚠️ **Pagination simple `limit` + `offset`** — PAS de curseur keyset
 *    (la table a 28 rows stables, pas de mutation concurrente). Le
 *    service retourne `{ items, total, limit, offset }` — `total` est
 *    calculé côté repo (COUNT parallèle au SELECT paginé), `limit` et
 *    `offset` sont renvoyés en **echo** pour que le client calcule le
 *    nombre de pages.
 *
 * ⚠️ **`isActive` default — appliqué par le SERVICE (PAS par Zod)** —
 *    le DTO laisse `isActive` optionnel ; le service convertit
 *    `undefined → true` avant l'appel au repo. Conséquence
 *    observable : `GET /product-types` (sans query) retourne
 *    **uniquement les types actifs** (comportement attendu par les
 *    formulaires de création qui ne doivent pas proposer les types
 *    désactivés). L'admin qui veut les désactivés passe
 *    `?isActive=false` explicitement.
 *
 *    ⚠️ **Pourquoi pas Zod `.default(true)` ?** — un default Zod
 *    s'appliquerait aussi à `?isActive=` (chaîne vide) qui pourrait
 *    être interprété comme « pas de préférence » par le client. Le
 *    service distingue `undefined → true` (défaut) d'une valeur
 *    explicite (`false` respecté).
 *
 * ⚠️ **Guards globaux** — `SessionGuard` + `OrganizationGuard` +
 *    `PermissionsGuard` sont `APP_GUARD` mais **no-op** sur les routes
 *    `@Public()` (le `PublicGuard` les skippe). Le `RequestContext`
 *    injecté a `userId: null` + `organizationIds: []`.
 *
 * ⚠️ **Pas de collision de routes** —
 *    - `GET /product-types` (2 segments après marketplace) — distinct
 *      de `GET /product-types/:code` (3 segments).
 *    - Distinct de `GET /categories/:id` (base différente).
 *    - NestJS matche par préfixe de contrôleur — aucun conflit.
 *
 * ⚠️ **Pas de `@HttpCode` explicite** — les deux routes sont `GET` et
 *    retournent 200 par défaut (aucune création, aucun `void`).
 *
 * Dépend de :
 *   - `./product-types.service.ts` (`ProductTypesService`, 2 méthodes
 *     read-only)
 *   - `./product-types.dto.ts` (schémas Zod + classes OpenAPI + types)
 *   - `../../../common/decorators/current-context.decorator.ts`
 *     (`CurrentContext`, `RequestContext`)
 *   - `../../../common/decorators/public.decorator.ts` (`Public`)
 *   - `../../../common/pipes/zod-validation.pipe.ts`
 *
 * Ressources DB touchées : `product_types` (via service → repo).
 *
 * Migrations d'origine :
 *   - `0018_commerce_payroll` (create + seed 28 types)
 *   - `0021_rls_supabase_hardening` (REVOKE INSERT/UPDATE/DELETE)
 */

import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import {
  CurrentContext,
  type RequestContext,
} from '../../../common/decorators/current-context.decorator';
import { Public } from '../../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import {
  ListProductTypesQueryDto,
  ListProductTypesQuerySchema,
  ListProductTypesResponseDto,
  ProductTypeResponse,
  type ListProductTypesQuery,
} from './product-types.dto';
import { ProductTypesService } from './product-types.service';

// ══════════════════════════════════════════════════════════════════════════════
// CONTROLLER
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Contrôleur HTTP du référentiel global des types de produits.
 *
 * ⚠️ **READ-ONLY** — seules 2 méthodes exposées (`list`, `findByCode`).
 *    Aucune écriture (le `REVOKE` DB le garantit en dernier rempart,
 *    la spec anti-régression vérifie côté API).
 *
 * ⚠️ **Les deux routes sont `@Public()`** — pas de session, pas de
 *    permission. Le `RequestContext` injecté est anonyme
 *    (`userId: null`, `organizationIds: []`).
 */
@ApiTags('marketplace/product-types')
@ApiCookieAuth('sessionCookie')
@Controller('marketplace/product-types')
export class ProductTypesController {
  constructor(private readonly svc: ProductTypesService) {}

  // ══════════════════════════════════════════════════════════════════════════
  // GET /v1/marketplace/product-types — liste paginée
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Liste paginée des types de produits (référentiel global).
   *
   * ⚠️ **Pagination simple `limit` + `offset`** — 28 rows stables
   *    (seed migration 0018). Tri déterministe `(sort_order ASC,
   *    code ASC)`. Le client peut paginer sans curseur : l'offset est
   *    fiable (table read-only, pas de mutation concurrente).
   *
   * ⚠️ **`isActive` default `true` appliqué par le SERVICE** —
   *    `GET /product-types` (sans query) retourne **uniquement les
   *    types actifs**. L'admin qui veut les désactivés passe
   *    `?isActive=false` explicitement. Voir JSDoc en tête de
   *    fichier pour la justification du default applicatif (vs Zod
   *    default).
   *
   * ⚠️ **`total` calculé côté repo** — `Promise.all` (COUNT + SELECT
   *    paginé) — `total` reflète le nombre TOTAL de rows matchant les
   *    filtres, PAS le nombre dans la page courante. Le client calcule
   *    `Math.ceil(total / limit)` pour le nombre de pages.
   *
   * ⚠️ **Aucun throw** — liste vide valide (`items: []`, `total: 0`).
   *
   * ⚠️ **Pas de `@RequirePermission`** — endpoint `@Public()`.
   *
   * @param ctx   Contexte tenant anonyme (`@Public()`)
   * @param query Filtres + pagination (validés par
   *              `ListProductTypesQuerySchema`)
   * @returns     `{ items, total, limit, offset }` — projection
   *              `ProductTypeResponse` (8 champs)
   */
  @Get()
  @Public()
  @ApiOperation({
    summary: 'Lister les types de produits (référentiel global)',
    description:
      'Retourne les types de produits disponibles (28 rows stables, ' +
      'seed migration 0018). Pagination simple `limit` + `offset`. ' +
      'Tri déterministe `(sort_order ASC, code ASC)`. `isActive` ' +
      'absent → actifs seulement (default applicatif). Aucune ' +
      'authentification requise.',
  })
  @ApiQuery({ type: ListProductTypesQueryDto })
  @ApiResponse({
    status: 200,
    type: ListProductTypesResponseDto,
    description: 'Liste paginée des types de produits',
  })
  @ApiResponse({ status: 400, description: 'Query invalide' })
  async list(
    @CurrentContext() ctx: RequestContext,
    @Query(new ZodValidationPipe(ListProductTypesQuerySchema))
    query: ListProductTypesQuery,
  ): Promise<ListProductTypesResponseDto> {
    return this.svc.list(ctx, query);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // GET /v1/marketplace/product-types/:code — détail par code
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Charge un type de produit par son **code** (`tshirt`, `sneaker`,
   * etc.).
   *
   * ⚠️ **Inclut les types désactivés** — le repo ne filtre PAS sur
   *    `is_active`. Un article historique peut référencer un type
   *    désactivé via `catalog_items.product_type_code` — le client
   *    veut afficher son `label` même s'il n'est plus proposé dans les
   *    nouvelles créations. Le 404 n'arrive QUE si le code est
   *    totalement inconnu (jamais seedé ou supprimé par migration).
   *
   * ⚠️ **Pas de `ParseUUIDPipe`** — `:code` est une string snake_case,
   *    PAS un UUID. La validation est implicite : si le code n'existe
   *    pas en DB, le service retourne 404 uniforme
   *    `product_types.not_found`.
   *
   * ⚠️ **Pas de `@RequirePermission`** — endpoint `@Public()`.
   *
   * @param ctx  Contexte tenant anonyme (`@Public()`)
   * @param code Code snake_case du type (`tshirt`, `sneaker`, etc.)
   * @returns    Le DTO complet (8 champs)
   *
   * @throws NotFoundException (404, `product_types.not_found`) si le
   *         code est inconnu (jamais seedé ou supprimé par migration)
   */
  @Get(':code')
  @Public()
  @ApiOperation({
    summary: 'Détail d’un type de produit (par code)',
    description:
      'Retourne le type identifié par `:code`. Inclut les types ' +
      'désactivés (articles historiques). Le code est une string ' +
      'snake_case, PAS un UUID. Aucune authentification requise.',
  })
  @ApiParam({
    name: 'code',
    description:
      'Code snake_case du type (`tshirt`, `sneaker`, `sac-a-main`, …)',
    example: 'tshirt',
  })
  @ApiResponse({
    status: 200,
    type: ProductTypeResponse,
    description: 'Type de produit retourné',
  })
  @ApiResponse({
    status: 404,
    description: 'Code inconnu — code `product_types.not_found`',
  })
  async findByCode(
    @CurrentContext() ctx: RequestContext,
    @Param('code') code: string,
  ): Promise<ProductTypeResponse> {
    return this.svc.findByCode(ctx, code);
  }
}
