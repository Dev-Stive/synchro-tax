/**
 * Rôle : Contrôleur HTTP des **catégories hiérarchiques de produits**
 * (marketplace). **6 endpoints** sous `/v1/marketplace/categories/*`
 * (préfixe `v1` posé par `main.ts`) :
 *
 *    | Verbe  | Route                                              | Méthode service  | Auth                |
 *    |---|---|---|---|
 *    | `GET`    | `/v1/marketplace/categories/tree`                 | `findTree`       | `marketplace.read`  |
 *    | `GET`    | `/v1/marketplace/categories/:id`                  | `findById`       | `marketplace.read`  |
 *    | `GET`    | `/v1/marketplace/categories`                      | `list`           | `marketplace.read`  |
 *    | `POST`   | `/v1/marketplace/categories`                      | `create`         | `marketplace.write` |
 *    | `PATCH`  | `/v1/marketplace/categories/:id`                  | `update`         | `marketplace.write` |
 *    | `DELETE` | `/v1/marketplace/categories/:id`                  | `softDisable`    | `marketplace.write` |
 *
 * ⚠️ **Pas de route publique** — les catégories sont **admin-only**
 *    (contrairement à `catalog-items`). Le client public consomme
 *    `categoryCode` / `categoryName` / `categoryImageUrl` **agrégés**
 *    par la vue `v_public_catalog_items` dans les réponses de
 *    `GET /v1/marketplace/:slug/catalog-items/*`. Aucun endpoint
 *    `@Public()` dans ce contrôleur.
 *
 * ⚠️ **ORDRE CRITIQUE — `GET /tree` AVANT `GET /:id`** — NestJS matche
 *    la première route déclarée. `tree` est un segment statique qui
 *    matcherait aussi `:id` (comme une string). Sans ce `@Get('tree')`
 *    placé avant `@Get(':id')`, la requête `GET /v1/marketplace/categories/tree`
 *    serait interprétée comme `GET /:id` avec `:id = 'tree'` →
 *    `ParseUUIDPipe` rejette → 400 `Invalid UUID`. En déclarant
 *    `@Get('tree')` AVANT `@Get(':id')`, la route statique gagne.
 *
 *    Convention de lecture : `tree` → `:id` → racine → POST → PATCH →
 *    DELETE. En pratique NestJS ne matche pas `POST /:id` (n'existe
 *    pas) mais l'ordre reste stable par convention.
 *
 * ⚠️ **Guards globaux** — `SessionGuard` + `OrganizationGuard` +
 *    `PermissionsGuard` (`APP_GUARD` dans `AppModule`). Le contexte org
 *    est posé par `OrganizationGuard` depuis
 *    `user_sessions.organization_id` — le client qui veut switcher
 *    d'org se reconnecte sur un autre slug. Aucun `@UseGuards(...)`
 *    local (duplication + risque de double exécution).
 *
 * ⚠️ **Permissions** — `MARKETPLACE_READ` (GET) / `MARKETPLACE_WRITE`
 *    (POST/PATCH/DELETE). Dette V0 résolue (plus de fallback
 *    `accounting.*`).
 *
 * ⚠️ **`DELETE /:id` = SOFT-DISABLE (200 OK + body)** — verbe HTTP
 *    `DELETE` par convention REST, mais l'action est
 *    `softDisable()` (UPDATE `is_active = false`). **Contrairement à
 *    `CatalogItemsController.softDisable` qui renvoie 204 (void)**,
 *    ici le service renvoie la row mise à jour (`CategoryResponse`).
 *    Le body permet à l'UI d'afficher l'état final confirmé
 *    (`isActive: false`) sans re-fetch. **Pas de `@HttpCode(204)`** —
 *    NestJS retourne 200 par défaut sur DELETE avec body.
 *
 * ⚠️ **`code` IMMUABLE** — exclu du `UpdateCategoryRequest` par
 *    construction (Zod `.strict()`). Une tentative d'override → 400
 *    Zod. Changer un code casserait les références stables (exports
 *    CSV, webhooks `invoices/issued`, règles d'automatisation).
 *
 * ⚠️ **Invariants métier portés par le service** :
 *    - **`update` — cycle detection** — `wouldCreateCycle()` appelé
 *      AVANT l'UPDATE quand `parentId` est fourni et non-null. Cycle
 *      détecté → **422 `categories.cycle_detected`**. Aucune
 *      protection DB contre les cycles (PostgreSQL accepte A → B → A).
 *    - **`softDisable` — 404 vs 409** — `null` du repo signifie
 *      « introuvable » OU « déjà désactivé ». Le service fetch pour
 *      distinguer **404 `categories.not_found`** de **409
 *      `categories.already_disabled`**.
 *
 * ⚠️ **`findTree` — arbre récursif** — `includeInactive` et `maxDepth`
 *    contrôlent la profondeur et le filtrage des désactivées. Pas de
 *    pagination (arbre borné par `maxDepth` ≤ 10). Le client pagine
 *    naturellement en explorant les branches.
 *
 * ⚠️ **Codes d'erreur stables** émis par le service :
 *    - `categories.not_found` (404)
 *    - `categories.already_disabled` (409)
 *    - `categories.cycle_detected` (422)
 *
 * Dépend de :
 *   - `./categories.service.ts` (`CategoriesService`, 6 méthodes)
 *   - `./categories.dto.ts` (schémas Zod + classes OpenAPI + types)
 *   - `../marketplace.permissions.ts` (`MARKETPLACE_PERMISSIONS`)
 *   - `../../../common/decorators/current-context.decorator.ts`
 *     (`CurrentContext`, `RequestContext`)
 *   - `../../../common/decorators/require-permission.decorator.ts`
 *   - `../../../common/pipes/zod-validation.pipe.ts`
 *
 * Ressources DB touchées : `product_categories` (via service → repo).
 *
 * Migrations d'origine :
 *   - `0018_commerce_payroll` (create + CHECK)
 *   - `0021_rls_supabase_hardening` (RLS)
 *   - `0024_organization_marketplace` (utilisée par
 *     `v_public_catalog_items` via `JOIN product_categories`)
 */

import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBody,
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
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import { MARKETPLACE_PERMISSIONS } from '../marketplace.permissions';
import {
  CategoryResponse,
  CategoryTreeResponseDto,
  CreateCategoryRequest,
  CreateCategorySchema,
  GetCategoryTreeQueryDto,
  GetCategoryTreeQuerySchema,
  ListCategoriesQueryDto,
  ListCategoriesQuerySchema,
  ListCategoriesResponseDto,
  UpdateCategoryRequest,
  UpdateCategorySchema,
  type CreateCategoryDto,
  type GetCategoryTreeQuery,
  type ListCategoriesQuery,
  type UpdateCategoryDto,
} from './categories.dto';
import { CategoriesService } from './categories.service';

// ══════════════════════════════════════════════════════════════════════════════
// CONTROLLER
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Contrôleur HTTP des catégories hiérarchiques (marketplace).
 *
 * ⚠️ **Ordre des méthodes critique** — `findTree` (`/tree`) avant
 *    `findById` (`/:id`). Voir §Ordre critique du header JSDoc.
 */
@ApiTags('marketplace/categories')
@ApiCookieAuth('sessionCookie')
@Controller('marketplace/categories')
export class CategoriesController {
  constructor(private readonly svc: CategoriesService) {}

  // ══════════════════════════════════════════════════════════════════════════
  // GET /v1/marketplace/categories/tree — arbre complet
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Charge l'arbre complet des catégories (racines + descendants
   * récursifs jusqu'à `maxDepth`).
   *
   * ⚠️ **ORDRE CRITIQUE — DÉCLARÉ AVANT `findById`** — `tree` est un
   *    segment statique qui serait matché par `GET /:id` si `findById`
   *    était déclaré en premier. Résultat : `:id = 'tree'` →
   *    `ParseUUIDPipe` → 400. En déclarant `findTree` AVANT, la route
   *    `/tree` gagne et n'est jamais interprétée comme UUID.
   *
   * ⚠️ **Pas de pagination** — l'arbre est borné par `maxDepth` ≤ 10
   *    (protection anti-DoS). Le client explore les branches
   *    naturellement. Payload borné à ~500 catégories × ~400 octets =
   *    ~200 Ko max (sous la limite NestJS 10 Mo).
   *
   * ⚠️ **Construction 2 passes côté service** — le repo retourne une
   *    liste plate triée `(depth, sort_order, name, id)`. Le service
   *    construit l'arbre en O(n) (Map + attachement).
   *
   * ⚠️ **`includeInactive`** — par défaut `false` (arbre actif
   *    uniquement). `true` inclut les catégories désactivées. Utile
   *    pour l'admin qui veut voir l'historique complet.
   *
   * @param ctx   Contexte requête (org-scoped)
   * @param query Filtres validés par `GetCategoryTreeQuerySchema`
   * @returns     `{ items }` — arbre complet (racines en tête, chaque
   *              nœud avec `children[]` récursifs)
   *
   * @throws ForbiddenException (403, `marketplace.read`) si permission
   *         absente
   */
  @Get('tree')
  @RequirePermission(MARKETPLACE_PERMISSIONS.MARKETPLACE_READ)
  @ApiOperation({
    summary: 'Arbre complet des catégories (racines + descendants)',
    description:
      'Retourne la hiérarchie des catégories en une seule requête ' +
      '(`WITH RECURSIVE`). Filtres : `includeInactive` (défaut `false`), ' +
      '`maxDepth` (1–10, défaut 5). Pas de pagination — arbre borné.',
  })
  @ApiQuery({ type: GetCategoryTreeQueryDto })
  @ApiResponse({
    status: 200,
    type: CategoryTreeResponseDto,
    description: 'Arbre complet des catégories',
  })
  @ApiResponse({ status: 400, description: 'Query invalide' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({
    status: 403,
    description: 'Permission `marketplace.read` absente',
  })
  async findTree(
    @CurrentContext() ctx: RequestContext,
    @Query(new ZodValidationPipe(GetCategoryTreeQuerySchema))
    query: GetCategoryTreeQuery,
  ): Promise<CategoryTreeResponseDto> {
    return this.svc.findTree(ctx, query);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // GET /v1/marketplace/categories/:id — détail
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Détail d'une catégorie par UUID.
   *
   * ⚠️ **DÉCLARÉ APRÈS `findTree`** — évite que `GET /tree` soit
   *    capté comme `:id = 'tree'` (voir §Ordre critique du header).
   *
   * ⚠️ **Inclut les catégories désactivées** — la route ne filtre pas
   *    sur `isActive`. Utile pour l'audit / la réactivation.
   *
   * @param ctx Contexte requête
   * @param id  UUID de la catégorie (validé par `ParseUUIDPipe` — 400
   *            si mal formé, émis AVANT le handler)
   * @returns   Le DTO catégorie complet (12 champs)
   *
   * @throws NotFoundException (404, `categories.not_found`) si
   *         introuvable ou hors périmètre RLS
   */
  @Get(':id')
  @RequirePermission(MARKETPLACE_PERMISSIONS.MARKETPLACE_READ)
  @ApiOperation({
    summary: 'Détail d’une catégorie',
    description:
      'Retourne la catégorie identifiée par `:id`. Inclut les ' +
      'catégories désactivées (audit / réactivation).',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'UUID de la catégorie',
    example: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  })
  @ApiResponse({
    status: 200,
    type: CategoryResponse,
    description: 'Catégorie retournée',
  })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({
    status: 403,
    description: 'Permission `marketplace.read` absente',
  })
  @ApiResponse({
    status: 404,
    description: 'Catégorie introuvable — code `categories.not_found`',
  })
  async findById(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CategoryResponse> {
    return this.svc.findById(ctx, id);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // GET /v1/marketplace/categories — liste paginée
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Liste paginée des catégories de l'organisation courante.
   *
   * ⚠️ **Tri keyset `(sortOrder ASC, name ASC, id ASC)`** — ordre
   *    éditorial, puis alphabétique, puis tie-breaker stable. Curseur
   *    opaque base64url (module-local `categories`).
   *
   * ⚠️ **`parentId` — 3 états** :
   *      - absent → toutes les catégories (racines + enfants)
   *      - `?parentId=null` ou `?parentId=` (vide) → racines uniquement
   *      - `?parentId=<uuid>` → enfants directs
   *
   * ⚠️ **`isActive` absent = TOUTES** — l'admin veut voir les
   *    catégories désactivées pour les réactiver. Un client
   *    `catalog-items` (formulaire de création) passera
   *    `isActive: true` pour ne proposer que les sélectionnables.
   *
   * ⚠️ **`search`** — ILIKE sur `name` et `code`. Pas d'index trigram
   *    côté DB (catégories < 100 par org typique), scan séquentiel
   *    acceptable.
   *
   * @param ctx   Contexte requête
   * @param query Filtres validés par `ListCategoriesQuerySchema`
   * @returns     `{ items, nextCursor }` — projection plate
   *              `CategoryResponse` (pas d'arbre — utiliser `/tree`
   *              pour la hiérarchie)
   *
   * @throws ForbiddenException (403, `marketplace.read`) si permission
   *         absente
   */
  @Get()
  @RequirePermission(MARKETPLACE_PERMISSIONS.MARKETPLACE_READ)
  @ApiOperation({
    summary: 'Liste paginée des catégories (plates)',
    description:
      'Retourne les catégories de l’organisation courante avec filtres ' +
      '(`parentId` — 3 états, `isActive`, `search`) et pagination keyset ' +
      '(sortOrder ASC, name ASC, id ASC). `isActive` absent retourne ' +
      'TOUTES les catégories (actives + désactivées). Pour l’arbre ' +
      'hiérarchique, utiliser `/tree`.',
  })
  @ApiQuery({ type: ListCategoriesQueryDto })
  @ApiResponse({
    status: 200,
    type: ListCategoriesResponseDto,
    description: 'Liste paginée des catégories',
  })
  @ApiResponse({ status: 400, description: 'Query invalide' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({
    status: 403,
    description: 'Permission `marketplace.read` absente',
  })
  async list(
    @CurrentContext() ctx: RequestContext,
    @Query(new ZodValidationPipe(ListCategoriesQuerySchema))
    query: ListCategoriesQuery,
  ): Promise<ListCategoriesResponseDto> {
    return this.svc.list(ctx, query);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // POST /v1/marketplace/categories — création
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Crée une nouvelle catégorie.
   *
   * ⚠️ **`requireOrgId` côté service** — la création a besoin de
   *    `ctx.organizationId` (passé explicitement au repo pour
   *    l'INSERT). Son absence = bug câblage (OrganizationGuard
   *    manquant) → 500.
   *
   * ⚠️ **`code` IMMUABLE** — une fois créé, le `code` ne peut plus
   *    être modifié (exclu du PATCH). C'est une référence stable dans
   *    les exports/webhooks. Un doublon `(organization_id, code)` →
   *    SQLSTATE 23505 → **409 `categories.code_taken`** via le filtre
   *    global.
   *
   * ⚠️ **`parentId` — PAS de cycle check** — la catégorie n'existe
   *    pas encore, elle ne peut pas être son propre ancêtre. Le
   *    `parentId` fourni pointe vers une catégorie existante de la
   *    même org (FK composite). Un `parentId` d'une autre org →
   *    SQLSTATE 23503 → **409** via le filtre global.
   *
   * @param ctx  Contexte requête
   * @param body Body validé par `CreateCategorySchema`
   * @returns    Le DTO créé (12 champs)
   *
   * @throws ConflictException (409) si `code` déjà pris (23505) ou
   *         `parentId` cross-org (23503)
   * @throws ForbiddenException (403) si permission absente
   */
  @Post()
  @RequirePermission(MARKETPLACE_PERMISSIONS.MARKETPLACE_WRITE)
  @ApiOperation({
    summary: 'Créer une catégorie',
    description:
      'Ajoute une catégorie. `code` immuable après création (référence ' +
      'stable exports/webhooks). `parentId` optionnel (racine si absent). ' +
      'Unicité `(organization_id, code)` → 409 si doublon.',
  })
  @ApiBody({ type: CreateCategoryRequest })
  @ApiResponse({
    status: 201,
    type: CategoryResponse,
    description: 'Catégorie créée',
  })
  @ApiResponse({
    status: 400,
    description:
      'Body invalide — code mal formé, name trop long, imageUrl non-HTTPS',
  })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({
    status: 403,
    description: 'Permission `marketplace.write` absente',
  })
  @ApiResponse({
    status: 409,
    description:
      '`code` déjà utilisé dans l’organisation (23505) ou `parentId` ' +
      'invalide cross-org (23503)',
  })
  async create(
    @CurrentContext() ctx: RequestContext,
    @Body(new ZodValidationPipe(CreateCategorySchema))
    body: CreateCategoryDto,
  ): Promise<CategoryResponse> {
    return this.svc.create(ctx, body);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // PATCH /v1/marketplace/categories/:id — mise à jour
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Patch partiel d'une catégorie.
   *
   * ⚠️ **`code` IMMUABLE** — exclu du DTO par `.strict()`. Une
   *    tentative d'override → 400 Zod.
   *
   * ⚠️ **INVARIANT — cycle check AVANT l'UPDATE** — quand `parentId`
   *    est fourni et non-null, le service appelle `wouldCreateCycle()`
   *    AVANT l'UPDATE. Cycle détecté → **422
   *    `categories.cycle_detected`**.
   *
   *    Le check est fait pour TOUS les cas d'UPDATE `parentId` :
   *      - `parentId === undefined` (absent) → pas de check, UPDATE direct.
   *      - `parentId === null` (promotion racine) → pas de check (une
   *        racine n'a pas d'ancêtre).
   *      - `parentId === <uuid>` (reparenting) → check obligatoire.
   *
   * ⚠️ **`wouldCreateCycle` couvre aussi le self-parent**
   *    (`parentId === id`) — EXISTS retourne true. Le CHECK DB
   *    `product_categories_no_self_parent` offre une double protection
   *    (mais le service catch en premier pour un message UX propre).
   *
   * ⚠️ **`parentId` invalide (cross-org)** — `wouldCreateCycle`
   *    retourne `false` (RLS filtre la chaîne), puis l'UPDATE lève
   *    23503 (FK composite), mappé en **409** par le filtre global.
   *
   * ⚠️ **Body vide accepté** — PATCH idempotent (retourne la row
   *    courante sans UPDATE).
   *
   * @param ctx  Contexte requête
   * @param id   UUID de la catégorie
   * @param body Champs validés par `UpdateCategorySchema`
   * @returns    Le DTO mis à jour (12 champs)
   *
   * @throws NotFoundException (404, `categories.not_found`) si
   *         introuvable / autre org
   * @throws UnprocessableEntityException (422, `categories.cycle_detected`)
   *         si cycle hiérarchique détecté
   * @throws ConflictException (409) si `parentId` cross-org (23503)
   */
  @Patch(':id')
  @RequirePermission(MARKETPLACE_PERMISSIONS.MARKETPLACE_WRITE)
  @ApiOperation({
    summary: 'Mettre à jour une catégorie',
    description:
      'Patch partiel : `name`, `parentId`, `description`, `imageUrl`, ' +
      '`iconName`, `sortOrder`, `isActive`. `code` est IMMUABLE. ' +
      '`parentId` est validé contre les cycles (`wouldCreateCycle`) — ' +
      'cycle → 422 `categories.cycle_detected`. Body vide accepté ' +
      '(idempotent).',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'UUID de la catégorie',
  })
  @ApiBody({ type: UpdateCategoryRequest })
  @ApiResponse({
    status: 200,
    type: CategoryResponse,
    description: 'Catégorie mise à jour',
  })
  @ApiResponse({ status: 400, description: 'Body invalide' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({
    status: 403,
    description: 'Permission `marketplace.write` absente',
  })
  @ApiResponse({
    status: 404,
    description: 'Catégorie introuvable — code `categories.not_found`',
  })
  @ApiResponse({
    status: 409,
    description: '`parentId` invalide cross-org (23503)',
  })
  @ApiResponse({
    status: 422,
    description:
      'Cycle hiérarchique détecté — code `categories.cycle_detected`',
  })
  async update(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateCategorySchema))
    body: UpdateCategoryDto,
  ): Promise<CategoryResponse> {
    return this.svc.update(ctx, id, body);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // DELETE /v1/marketplace/categories/:id — soft-disable
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Désactive une catégorie (`is_active = false`).
   *
   * ⚠️ **SOFT-DISABLE, pas hard DELETE** — la ligne reste en base (FK
   *    `catalog_items_category_fk` NO ACTION bloque + préservation
   *    historique). Seul `is_active` est basculé. Les sous-catégories
   *    actives restent attachées à leur parent désactivé (pas de
   *    cascade) — décision V1.
   *
   * ⚠️ **Réversible** — réactivation via `PATCH { isActive: true }`.
   *
   * ⚠️ **INVARIANT — 404 vs 409** — le repo retourne `null` en cas
   *    d'introuvable OU déjà désactivé (indistinguable). Le service
   *    fetch pour distinguer :
   *      - row absente → **404 `categories.not_found`**
   *      - row présente + `is_active=false` → **409
   *        `categories.already_disabled`**
   *
   * ⚠️ **200 OK avec body** (pas 204) — le service renvoie la row
   *    désactivée (`CategoryResponse`). **Contrairement à
   *    `CatalogItemsController.softDisable`** qui renvoie `void` →
   *    204. Ici le client bénéficie du retour (état final confirmé :
   *    `isActive: false`) sans re-fetch. NestJS retourne 200 par
   *    défaut sur DELETE avec body — pas de `@HttpCode(204)`.
   *
   * ⚠️ **Code non libéré** — l'index unique `(organization_id, code)`
   *    ignore `is_active`. Un code reste attaché à sa catégorie même
   *    désactivée. Pour réutiliser un code : suppression manuelle SQL
   *    (pas supporté via API).
   *
   * @param ctx Contexte requête
   * @param id  UUID de la catégorie
   * @returns   Le DTO désactivé (`isActive: false`)
   *
   * @throws NotFoundException (404, `categories.not_found`) si
   *         introuvable / autre org
   * @throws ConflictException (409, `categories.already_disabled`) si
   *         déjà désactivée
   */
  @Delete(':id')
  @RequirePermission(MARKETPLACE_PERMISSIONS.MARKETPLACE_WRITE)
  @ApiOperation({
    summary: 'Désactiver une catégorie (soft-disable)',
    description:
      'Désactive la catégorie (`is_active = false`). Les articles et ' +
      'sous-catégories référencés restent en base (historique préservé). ' +
      'Pas de cascade. Réversible via `PATCH { isActive: true }`. ' +
      'Retourne la catégorie désactivée (200 OK avec body).',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'UUID de la catégorie',
  })
  @ApiResponse({
    status: 200,
    type: CategoryResponse,
    description: 'Catégorie désactivée (avec body)',
  })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({
    status: 403,
    description: 'Permission `marketplace.write` absente',
  })
  @ApiResponse({
    status: 404,
    description: 'Catégorie introuvable — code `categories.not_found`',
  })
  @ApiResponse({
    status: 409,
    description:
      'Catégorie déjà désactivée — code `categories.already_disabled`',
  })
  async softDisable(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CategoryResponse> {
    return this.svc.softDisable(ctx, id);
  }
}
