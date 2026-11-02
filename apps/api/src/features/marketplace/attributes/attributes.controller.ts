/**
 * Rôle : Contrôleur HTTP des **attributs produits** (marketplace) —
 * **8 endpoints** consolidés sous `/v1/marketplace/*` (préfixe `v1`
 * posé par `main.ts`) :
 *
 *    **Définitions (org-scoped) — 5 endpoints** :
 *    | Verbe  | Route                                                    | Méthode service             | Auth              |
 *    |---|---|---|---|
 *    | `GET`    | `/v1/marketplace/attribute-definitions`                  | `listDefinitions`          | `marketplace.read` |
 *    | `GET`    | `/v1/marketplace/attribute-definitions/:id`              | `findDefinitionById`       | `marketplace.read` |
 *    | `POST`   | `/v1/marketplace/attribute-definitions`                  | `createDefinition`         | `marketplace.write`|
 *    | `PATCH`  | `/v1/marketplace/attribute-definitions/:id`              | `updateDefinition`         | `marketplace.write`|
 *    | `DELETE` | `/v1/marketplace/attribute-definitions/:id`              | `softDisableDefinition`    | `marketplace.write`|
 *
 *    **Valeurs (org-scoped) — 3 endpoints** :
 *    | Verbe  | Route                                                    | Méthode service             | Auth              |
 *    |---|---|---|---|
 *    | `GET`    | `/v1/marketplace/catalog-items/:itemId/attributes`       | `listValuesForItem`        | `marketplace.read` |
 *    | `PUT`    | `/v1/marketplace/catalog-items/:itemId/attributes/:definitionId` | `upsertValue`      | `marketplace.write`|
 *    | `DELETE` | `/v1/marketplace/catalog-items/:itemId/attributes/:definitionId` | `deleteValue`      | `marketplace.write`|
 *
 * ⚠️ **Deux périmètres fonctionnels** :
 *    - **Définitions** — CRUD de l'axe d'attribut (`color`, `size`, …).
 *      Org-scoped via session (`OrganizationGuard` pose `ctx.organizationId`
 *      depuis `user_sessions.organization_id`).
 *    - **Valeurs** — assignation d'une valeur à un article du catalogue.
 *      Même contexte org-scoped ; `catalogItemId` et `definitionId` dans
 *      le path.
 *
 * ⚠️ **Base `@Controller('marketplace')`** — les deux groupes héritent
 *    du préfixe `/v1/marketplace/*` et cohabitent avec le
 *    `CatalogItemsController` (segment `catalog-items`). Les routes
 *    `/catalog-items/:itemId/attributes/*` sont PLUS PROFONDES que
 *    `/catalog-items/:id` — pas de collision NestJS (le matcher compare
 *    le nombre de segments).
 *
 * ⚠️ **ORDRE CRITIQUE** — les routes des **définitions** (segment
 *    statique `attribute-definitions`) sont déclarées avant celles des
 *    **valeurs** (`catalog-items/:itemId/...`). En pratique NestJS
 *    matche correctement car les patterns sont distincts, mais l'ordre
 *    statique-first reste la convention du module (cf. catalogue).
 *
 * ⚠️ **Guards globaux** — `SessionGuard` + `OrganizationGuard` +
 *    `PermissionsGuard` (déclarés `APP_GUARD` dans `AppModule`). Aucun
 *    `@UseGuards(...)` local — duplication inutile + risque de double
 *    exécution.
 *
 * ⚠️ **Pas de route publique** — contrairement à `catalog-items`, les
 *    attributs sont **admin-only** (l'admin configure les axes,
 *    l'utilisateur final ne les manipule pas). Le catalogue public
 *    (`v_public_catalog_items`) agrège les attributs en JSONB côté vue
 *    SQL — pas d'endpoint dédié.
 *
 * ⚠️ **Permissions** — `MARKETPLACE_READ` (GET) / `MARKETPLACE_WRITE`
 *    (POST/PATCH/DELETE/PUT). Dette V0 résolue : plus de fallback
 *    `accounting.*`.
 *
 * ⚠️ **Codes HTTP** :
 *    - `GET` → **200** (implicite)
 *    - `POST` → **201** (implicite, ressource créée)
 *    - `PATCH` → **200** (implicite)
 *    - `DELETE` définition → **200** (implicite, soft-disable retourne
 *      la row mise à jour)
 *    - `PUT` valeur → **200** (implicite, upsert idempotent)
 *    - `DELETE` valeur → **204** (`@HttpCode(NO_CONTENT)` explicite —
 *      le service retourne `void`)
 *
 * ⚠️ **Codes d'erreur stables** émis par le service :
 *    - `attributes.definition_not_found` (404)
 *    - `attributes.value_not_found` (404)
 *    - `attributes.already_disabled` (409)
 *    - `attributes.possible_values_required` (422)
 *    - `attributes.possible_values_forbidden` (422)
 *    - `attributes.value_type_mismatch` (422)
 *    - `attributes.value_not_in_possible_values` (422)
 *    - `attributes.value_too_long` (422)
 *
 * ⚠️ **`kind` immuable (`valueType`)** — exclus du `PATCH`. Une tentative
 *    d'override → 400 Zod (`.strict()`).
 *
 * ⚠️ **`code` immuable** — référence stable dans `v_public_catalog_items
 *    .attributes` (map `{ code: value }`) et les webhooks. Exclus du
 *    `PATCH`.
 *
 * Dépend de :
 *   - `./attributes.service.ts` (`AttributesService`, 8 méthodes)
 *   - `./attributes.dto.ts` (schémas Zod + classes OpenAPI + types)
 *   - `../marketplace.permissions.ts` (`MARKETPLACE_PERMISSIONS`)
 *   - `../../../common/decorators/current-context.decorator.ts`
 *     (`CurrentContext`, `RequestContext`)
 *   - `../../../common/decorators/require-permission.decorator.ts`
 *   - `../../../common/pipes/zod-validation.pipe.ts`
 *
 * Ressources DB touchées : `product_attribute_definitions`,
 *   `catalog_item_attribute_values` (via service → repo).
 *
 * Migrations d'origine :
 *   - `0018_commerce_payroll` (create)
 *   - `0021_rls_supabase_hardening` (RLS)
 *   - `0024_organization_marketplace` (vue publique + trigger
 *     `catalog_item_images_sync` — non concerné ici mais dépendance
 *     indirecte)
 */

import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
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
  AttributeDefinitionResponse,
  AttributeValueResponse,
  CreateAttributeDefinitionRequest,
  CreateAttributeDefinitionSchema,
  ListAttributeDefinitionsQueryDto,
  ListAttributeDefinitionsQuerySchema,
  ListAttributeDefinitionsResponseDto,
  ListAttributeValuesForItemResponseDto,
  SetAttributeValueRequest,
  SetAttributeValueSchema,
  UpdateAttributeDefinitionRequest,
  UpdateAttributeDefinitionSchema,
  type CreateAttributeDefinitionDto,
  type ListAttributeDefinitionsQuery,
  type SetAttributeValueDto,
  type UpdateAttributeDefinitionDto,
} from './attributes.dto';
import { AttributesService } from './attributes.service';

// ══════════════════════════════════════════════════════════════════════════════
// CONTROLLER
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Contrôleur HTTP des attributs produits (marketplace).
 *
 * ⚠️ **Ordre des méthodes** : définitions d'abord (segment statique
 *    `attribute-definitions`), puis valeurs (`catalog-items/:itemId/...`).
 *    Convention de lecture, pas une nécessité NestJS (patterns disjoints).
 */
@ApiTags('marketplace/attributes')
@ApiCookieAuth('sessionCookie')
@Controller('marketplace')
export class AttributesController {
  constructor(private readonly svc: AttributesService) {}

  // ══════════════════════════════════════════════════════════════════════════
  // DÉFINITIONS — LIST (GET /attribute-definitions)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Liste paginée des définitions d'attributs de l'organisation
   * courante.
   *
   * ⚠️ **Tri keyset `(sortOrder ASC, name ASC, id ASC)`** — ordre
   *    éditorial, puis alphabétique, puis tie-breaker stable. Curseur
   *    opaque base64url (module-local `attributes`).
   *
   * ⚠️ **`isActive` absent = TOUTES** — l'admin veut voir les
   *    définitions désactivées pour les réactiver. Un client
   *    `catalog-items` (formulaire de création) passera
   *    `isActive: true`.
   *
   * @param ctx   Contexte requête (org-scoped)
   * @param query Filtres + pagination (validés par
   *              `ListAttributeDefinitionsQuerySchema`)
   * @returns     `{ items, nextCursor }` — projection
   *              `AttributeDefinitionResponse`
   *
   * @throws ForbiddenException (403, `marketplace.read`) si la
   *         permission est absente
   */
  @Get('attribute-definitions')
  @RequirePermission(MARKETPLACE_PERMISSIONS.MARKETPLACE_READ)
  @ApiOperation({
    summary: 'Liste paginée des définitions d’attributs',
    description:
      'Retourne les définitions d’attributs de l’organisation courante ' +
      'avec filtres (`valueType`, `isActive`, `search`) et pagination ' +
      'keyset (sortOrder ASC, name ASC, id ASC). `isActive` absent ' +
      'retourne TOUTES les définitions (actives + désactivées).',
  })
  @ApiQuery({ type: ListAttributeDefinitionsQueryDto })
  @ApiResponse({
    status: 200,
    type: ListAttributeDefinitionsResponseDto,
    description: 'Liste paginée des définitions',
  })
  @ApiResponse({ status: 400, description: 'Query invalide' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({
    status: 403,
    description: 'Permission `marketplace.read` absente',
  })
  async listDefinitions(
    @CurrentContext() ctx: RequestContext,
    @Query(new ZodValidationPipe(ListAttributeDefinitionsQuerySchema))
    query: ListAttributeDefinitionsQuery,
  ): Promise<ListAttributeDefinitionsResponseDto> {
    return this.svc.listDefinitions(ctx, query);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // DÉFINITIONS — FIND BY ID (GET /attribute-definitions/:id)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Détail d'une définition par UUID.
   *
   * ⚠️ **Inclut les définitions désactivées** — la route ne filtre pas
   *    sur `isActive`. Utile pour l'audit / la réactivation.
   *
   * @param ctx Contexte requête
   * @param id  UUID de la définition (validé par `ParseUUIDPipe` — 400
   *            si mal formé, émis AVANT le handler)
   * @returns   Le DTO définition complet (11 champs)
   *
   * @throws NotFoundException (404, `attributes.definition_not_found`)
   *         si introuvable ou hors périmètre RLS
   */
  @Get('attribute-definitions/:id')
  @RequirePermission(MARKETPLACE_PERMISSIONS.MARKETPLACE_READ)
  @ApiOperation({
    summary: 'Détail d’une définition d’attribut',
    description:
      'Retourne la définition identifiée par `:id`. Inclut les ' +
      'définitions désactivées (audit / réactivation).',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'UUID de la définition',
    example: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  })
  @ApiResponse({
    status: 200,
    type: AttributeDefinitionResponse,
    description: 'Définition retournée',
  })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({
    status: 403,
    description: 'Permission `marketplace.read` absente',
  })
  @ApiResponse({
    status: 404,
    description:
      'Définition introuvable — code `attributes.definition_not_found`',
  })
  async findDefinitionById(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AttributeDefinitionResponse> {
    return this.svc.findDefinitionById(ctx, id);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // DÉFINITIONS — CREATE (POST /attribute-definitions)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Crée une nouvelle définition d'attribut.
   *
   * ⚠️ **`code` et `valueType` immuables** — `code` sert de clé stable
   *    dans `v_public_catalog_items.attributes` et les webhooks ;
   *    `valueType` détermine la forme des valeurs existantes. Une
   *    tentative de les changer ultérieurement → soft-disable + créer
   *    une nouvelle définition.
   *
   * ⚠️ **`possibleValues` — cohérence `valueType` validée par Zod** :
   *    `.refine()` impose « non-null pour select/multiselect, null sinon ».
   *    Une violation → 400 (`VALIDATION_ERROR`) AVANT le handler.
   *
   * ⚠️ **Unicité `code` par org** — la DB tranche via l'index partiel
   *    `(organization_id, code) WHERE is_active = TRUE` ? Non —
   *    l'unicité porte sur `(organization_id, code)` tout court (une
   *    définition désactivée garde son code réservé). Un doublon →
   *    SQLSTATE 23505 → **409** via le filtre global.
   *
   * @param ctx  Contexte requête
   * @param body Body validé par `CreateAttributeDefinitionSchema`
   * @returns    Le DTO créé (11 champs)
   *
   * @throws ConflictException (409) si `code` déjà pris (23505)
   * @throws ForbiddenException (403) si permission absente
   */
  @Post('attribute-definitions')
  @RequirePermission(MARKETPLACE_PERMISSIONS.MARKETPLACE_WRITE)
  @ApiOperation({
    summary: 'Créer une définition d’attribut',
    description:
      'Ajoute une définition d’attribut. `code` et `valueType` immuables ' +
      'après création. `possibleValues` obligatoire pour ' +
      'select/multiselect, interdit sinon (Zod `.refine()`).',
  })
  @ApiBody({ type: CreateAttributeDefinitionRequest })
  @ApiResponse({
    status: 201,
    type: AttributeDefinitionResponse,
    description: 'Définition créée',
  })
  @ApiResponse({
    status: 400,
    description:
      'Body invalide — code mal formé, possibleValues incohérents avec ' +
      'valueType, doublon dans possibleValues',
  })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({
    status: 403,
    description: 'Permission `marketplace.write` absente',
  })
  @ApiResponse({
    status: 409,
    description: '`code` déjà utilisé dans l’organisation (23505)',
  })
  async createDefinition(
    @CurrentContext() ctx: RequestContext,
    @Body(new ZodValidationPipe(CreateAttributeDefinitionSchema))
    body: CreateAttributeDefinitionDto,
  ): Promise<AttributeDefinitionResponse> {
    return this.svc.createDefinition(ctx, body);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // DÉFINITIONS — UPDATE (PATCH /attribute-definitions/:id)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Patch partiel d'une définition d'attribut.
   *
   * ⚠️ **`code` et `valueType` IMMUABLES** — exclus du DTO par
   *    `.strict()`. Une tentative d'override → 400 Zod.
   *
   * ⚠️ **Invariant cross-DTO `possibleValues` ↔ `valueType`** — quand
   *    `possibleValues` est fourni, le service fetch la définition pour
   *    vérifier la cohérence :
   *      - `valueType ∈ {select, multiselect}` → `possibleValues` requis
   *        (non-null, ≥ 1 élément).
   *      - Autres types → `possibleValues` doit être `null`.
   *    Failure → **422** (`attributes.possible_values_required` /
   *    `attributes.possible_values_forbidden`).
   *
   * ⚠️ **Retrait d'une valeur de `possibleValues`** — ne nettoie PAS les
   *    `catalog_item_attribute_values` existants (l'admin doit migrer
   *    manuellement).
   *
   * ⚠️ **Body vide accepté** — PATCH idempotent (retourne la row
   *    courante sans UPDATE).
   *
   * @param ctx  Contexte requête
   * @param id   UUID de la définition
   * @param body Champs validés par `UpdateAttributeDefinitionSchema`
   * @returns    Le DTO mis à jour
   *
   * @throws NotFoundException (404, `attributes.definition_not_found`)
   * @throws UnprocessableEntityException (422) si `possibleValues`
   *         incohérent avec `valueType`
   * @throws ConflictException (409) si nouveau `code` déjà pris
   */
  @Patch('attribute-definitions/:id')
  @RequirePermission(MARKETPLACE_PERMISSIONS.MARKETPLACE_WRITE)
  @ApiOperation({
    summary: 'Mettre à jour une définition d’attribut',
    description:
      'Patch partiel : `name`, `possibleValues`, `isRequired`, ' +
      '`sortOrder`, `isActive`. `code` et `valueType` sont IMMUABLES. ' +
      '`possibleValues` est validé contre le `valueType` (SELECT ' +
      'interne) — mismatch → 422. Body vide accepté (idempotent).',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'UUID de la définition',
  })
  @ApiBody({ type: UpdateAttributeDefinitionRequest })
  @ApiResponse({
    status: 200,
    type: AttributeDefinitionResponse,
    description: 'Définition mise à jour',
  })
  @ApiResponse({ status: 400, description: 'Body invalide' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({
    status: 403,
    description: 'Permission `marketplace.write` absente',
  })
  @ApiResponse({
    status: 404,
    description:
      'Définition introuvable — code `attributes.definition_not_found`',
  })
  @ApiResponse({
    status: 409,
    description: 'Nouveau `code` déjà utilisé dans l’organisation (23505)',
  })
  @ApiResponse({
    status: 422,
    description:
      '`possibleValues` incohérent avec le `valueType` — codes ' +
      '`attributes.possible_values_required` ou ' +
      '`attributes.possible_values_forbidden`',
  })
  async updateDefinition(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateAttributeDefinitionSchema))
    body: UpdateAttributeDefinitionDto,
  ): Promise<AttributeDefinitionResponse> {
    return this.svc.updateDefinition(ctx, id, body);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // DÉFINITIONS — SOFT-DISABLE (DELETE /attribute-definitions/:id)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Désactive une définition d'attribut (`is_active = false`).
   *
   * ⚠️ **SOFT-DISABLE, pas hard DELETE** — la ligne reste en base
   *    (les `catalog_item_attribute_values` qui la référencent restent
   *    lisibles). Seul `is_active` est basculé.
   *
   * ⚠️ **Réversible** — réactivation via `PATCH { isActive: true }`.
   *
   * ⚠️ **Distinction 404 vs 409** — le repo retourne `null` en cas
   *    d'introuvable OU déjà désactivé. Le service fetch pour
   *    distinguer **404 `attributes.definition_not_found`** de **409
   *    `attributes.already_disabled`**.
   *
   * ⚠️ **Code non libéré** — l'index unique `(organization_id, code)`
   *    ignore `is_active`. Un code reste attaché à sa définition même
   *    désactivée. Pour réutiliser un code : supprimer l'ancienne row
   *    (pas supporté via API — migration SQL manuelle).
   *
   * ⚠️ **Réponse 200 avec body** — le DTO mis à jour (`isActive=false`)
   *    est retourné. Contrairement à `CatalogItemsController.softDisable`
   *    qui renvoie 204, ici le service retourne la row (utile pour
   *    l'UI : confirmation d'état).
   *
   * @param ctx Contexte requête
   * @param id  UUID de la définition
   * @returns   Le DTO désactivé
   *
   * @throws NotFoundException (404, `attributes.definition_not_found`)
   * @throws ConflictException (409, `attributes.already_disabled`)
   */
  @Delete('attribute-definitions/:id')
  @RequirePermission(MARKETPLACE_PERMISSIONS.MARKETPLACE_WRITE)
  @ApiOperation({
    summary: 'Désactiver une définition d’attribut (soft-disable)',
    description:
      'Désactive la définition (`is_active = false`). Les valeurs ' +
      'd’attributs existantes restent en base (factures historiques). ' +
      'Réversible via `PATCH { isActive: true }`.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'UUID de la définition',
  })
  @ApiResponse({
    status: 200,
    type: AttributeDefinitionResponse,
    description: 'Définition désactivée',
  })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({
    status: 403,
    description: 'Permission `marketplace.write` absente',
  })
  @ApiResponse({
    status: 404,
    description:
      'Définition introuvable — code `attributes.definition_not_found`',
  })
  @ApiResponse({
    status: 409,
    description:
      'Définition déjà désactivée — code `attributes.already_disabled`',
  })
  async softDisableDefinition(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AttributeDefinitionResponse> {
    return this.svc.softDisableDefinition(ctx, id);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // VALEURS — LIST FOR ITEM (GET /catalog-items/:itemId/attributes)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Liste les valeurs d'attributs assignées à un article.
   *
   * ⚠️ **Pas de pagination** — bornée par le nombre de définitions
   *    actives de l'org (typiquement < 20). Payload < 4 Ko même avec
   *    tous les attributs remplis.
   *
   * ⚠️ **Pas de JOIN sur les noms** — la réponse contient les UUIDs
   *    bruts (`catalogItemId`, `attributeDefinitionId`, `organizationId`,
   *    `value`). Le client fait un JOIN côté frontend via
   *    `GET /attribute-definitions` (endpoint léger, mis en cache).
   *
   * ⚠️ **`catalogItemId` validé par `ParseUUIDPipe`** — 400 si mal
   *    formé, émis AVANT le handler. Si l'article n'existe pas (ou
   *    d'une autre org), la RLS retourne 0 row → liste vide
   *    (`{ items: [] }`), PAS 404. Sémantique « liste vide = aucune
   *    valeur », pas « article inexistant ».
   *
   * @param ctx           Contexte requête
   * @param catalogItemId UUID de l'article
   * @returns             `{ items }` — valeurs assignées (vide si
   *                      aucune)
   *
   * @throws ForbiddenException (403, `marketplace.read`) si permission
   *         absente
   */
  @Get('catalog-items/:itemId/attributes')
  @RequirePermission(MARKETPLACE_PERMISSIONS.MARKETPLACE_READ)
  @ApiOperation({
    summary: 'Lister les valeurs d’attributs assignées à un article',
    description:
      'Retourne les valeurs d’attributs assignées à l’article ' +
      '`catalogItemId` (UUIDs bruts, pas de noms — JOIN client via ' +
      '`GET /attribute-definitions`). Liste vide si aucune valeur ' +
      'assignée, PAS 404.',
  })
  @ApiParam({
    name: 'itemId',
    format: 'uuid',
    description: 'UUID de l’article du catalogue',
    example: '3c2e6679-7425-40de-944b-e07fc1f90ae7',
  })
  @ApiResponse({
    status: 200,
    type: ListAttributeValuesForItemResponseDto,
    description: 'Valeurs assignées (vide si aucune)',
  })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({
    status: 403,
    description: 'Permission `marketplace.read` absente',
  })
  async listValuesForItem(
    @CurrentContext() ctx: RequestContext,
    @Param('itemId', ParseUUIDPipe) catalogItemId: string,
  ): Promise<ListAttributeValuesForItemResponseDto> {
    return this.svc.listValuesForItem(ctx, catalogItemId);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // VALEURS — UPSERT (PUT /catalog-items/:itemId/attributes/:definitionId)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Upsert d'une valeur d'attribut sur un article.
   *
   * ⚠️ **`PUT` (idempotent)** — sémantique REST : créer OU remplacer.
   *    Un second appel avec la même valeur retourne 200 sans
   *    modification. Pour supprimer une valeur :
   *    `DELETE /catalog-items/:itemId/attributes/:definitionId`.
   *
   * ⚠️ **Validation sémantique par le service** — la forme de `value`
   *    est vérifiée contre le `valueType` de la définition AVANT
   *    l'UPSERT (le DTO ne connaît pas la définition) :
   *      - `text`        → string, max 500 chars
   *      - `number`      → number fini
   *      - `color`       → string `#RRGGBB`
   *      - `select`      → string ∈ `possibleValues`
   *      - `multiselect` → string[] ⊆ `possibleValues`
   *      - `boolean`     → boolean
   *    Mismatch → **422** (`attributes.value_type_mismatch` ou
   *    `attributes.value_not_in_possible_values`).
   *
   * ⚠️ **FK `catalog_items`** — si l'article n'existe pas (ou d'une
   *    autre org), la FK composite lève 23503 → **409** via le filtre
   *    global.
   *
   * ⚠️ **Définition introuvable** — 404
   *    `attributes.definition_not_found` (le service fetch la
   *    définition avant l'UPSERT pour valider `valueType`).
   *
   * @param ctx          Contexte requête
   * @param catalogItemId UUID de l'article (path)
   * @param definitionId  UUID de la définition (path)
   * @param body          Body validé par `SetAttributeValueSchema`
   * @returns             Le DTO de la valeur (upserted)
   *
   * @throws InternalServerErrorException (500) si `ctx.organizationId`
   *         absent (bug câblage)
   * @throws NotFoundException (404, `attributes.definition_not_found`)
   * @throws ConflictException (409) si FK `catalog_items` invalide (23503)
   * @throws UnprocessableEntityException (422) si `value` incompatible
   *         avec `valueType` ou hors `possibleValues` ou trop volumineux
   */
  @Put('catalog-items/:itemId/attributes/:definitionId')
  @RequirePermission(MARKETPLACE_PERMISSIONS.MARKETPLACE_WRITE)
  @ApiOperation({
    summary: 'Upsert une valeur d’attribut sur un article',
    description:
      'Crée ou remplace la valeur d’attribut `definitionId` sur l’article ' +
      '`itemId`. PUT = idempotent (2ᵉ appel identique = 200 sans ' +
      'modification). La forme de `value` est validée contre le ' +
      '`valueType` de la définition (SELECT interne, mismatch → 422).',
  })
  @ApiParam({
    name: 'itemId',
    format: 'uuid',
    description: 'UUID de l’article du catalogue',
  })
  @ApiParam({
    name: 'definitionId',
    format: 'uuid',
    description: 'UUID de la définition d’attribut',
  })
  @ApiBody({ type: SetAttributeValueRequest })
  @ApiResponse({
    status: 200,
    type: AttributeValueResponse,
    description: 'Valeur upsertée',
  })
  @ApiResponse({ status: 400, description: 'Body invalide' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({
    status: 403,
    description: 'Permission `marketplace.write` absente',
  })
  @ApiResponse({
    status: 404,
    description:
      'Définition introuvable — code `attributes.definition_not_found`',
  })
  @ApiResponse({
    status: 409,
    description: 'Article introuvable (FK `catalog_items` invalide — 23503)',
  })
  @ApiResponse({
    status: 422,
    description:
      'Valeur incompatible avec `valueType` — codes ' +
      '`attributes.value_type_mismatch`, ' +
      '`attributes.value_not_in_possible_values` ou ' +
      '`attributes.value_too_long`',
  })
  async upsertValue(
    @CurrentContext() ctx: RequestContext,
    @Param('itemId', ParseUUIDPipe) catalogItemId: string,
    @Param('definitionId', ParseUUIDPipe) definitionId: string,
    @Body(new ZodValidationPipe(SetAttributeValueSchema))
    body: SetAttributeValueDto,
  ): Promise<AttributeValueResponse> {
    return this.svc.upsertValue(ctx, catalogItemId, definitionId, body);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // VALEURS — DELETE (DELETE /catalog-items/:itemId/attributes/:definitionId)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Supprime la valeur d'attribut `definitionId` sur l'article
   * `itemId`.
   *
   * ⚠️ **HARD DELETE** — la valeur est physiquement supprimée. La
   *    définition reste (elle n'est pas désactivée par cette opération).
   *
   * ⚠️ **404 strict** — si la valeur n'existe pas (déjà supprimée ou
   *    jamais créée), le service lève **404
   *    `attributes.value_not_found`**. Pas d'idempotence sémantique
   *    (204 sur no-op) — décision V1 : DELETE strict, le client
   *    distingue « valeur absente » de « valeur supprimée ».
   *
   * ⚠️ **`204 No Content`** — pas de body de réponse. `@HttpCode(204)`
   *    explicite (le service retourne `void`).
   *
   * @param ctx          Contexte requête
   * @param catalogItemId UUID de l'article (path)
   * @param definitionId  UUID de la définition (path)
   *
   * @throws NotFoundException (404, `attributes.value_not_found`) si la
   *         valeur n'existe pas
   */
  @Delete('catalog-items/:itemId/attributes/:definitionId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission(MARKETPLACE_PERMISSIONS.MARKETPLACE_WRITE)
  @ApiOperation({
    summary: 'Supprimer une valeur d’attribut d’un article',
    description:
      'Supprime la valeur d’attribut `definitionId` sur l’article ' +
      '`itemId`. 404 strict si la valeur n’existe pas. 204 sans body ' +
      'en cas de succès.',
  })
  @ApiParam({
    name: 'itemId',
    format: 'uuid',
    description: 'UUID de l’article du catalogue',
  })
  @ApiParam({
    name: 'definitionId',
    format: 'uuid',
    description: 'UUID de la définition d’attribut',
  })
  @ApiResponse({ status: 204, description: 'Valeur supprimée' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({
    status: 403,
    description: 'Permission `marketplace.write` absente',
  })
  @ApiResponse({
    status: 404,
    description: 'Valeur introuvable — code `attributes.value_not_found`',
  })
  async deleteValue(
    @CurrentContext() ctx: RequestContext,
    @Param('itemId', ParseUUIDPipe) catalogItemId: string,
    @Param('definitionId', ParseUUIDPipe) definitionId: string,
  ): Promise<void> {
    return this.svc.deleteValue(ctx, catalogItemId, definitionId);
  }
}
