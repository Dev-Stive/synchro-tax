/**
 * Rôle : Contrôleur HTTP **plateforme** d'administration des
 * organisations — **3 endpoints consolidés** (fusion des anciens
 * `platform-organizations.controller` + `platform-marketplace.controller`
 * supprimés) :
 *
 *    1. `GET   /v1/platform/organizations`                             — liste GLOBALE
 *       (filtres fiscaux + filtres de curation unifiés).
 *    2. `PATCH /v1/platform/organizations/:id/marketplace/feature`     — curation
 *       (`isFeatured`, `sortOrder`).
 *    3. `POST  /v1/platform/organizations/:id/marketplace/unpublish`   — retrait forcé
 *       avec motif obligatoire (audit conformité).
 *
 * ⚠️ **`GET /v1/platform/organizations` — pas de segment `/marketplace/`** —
 *    l'organisation EST la marketplace (quand elle est active). Il n'y a
 *    pas de ressource « marketplace » séparée à lister — `isMarketplacePublic`
 *    est un flag sur l'org, `isFeatured`/`sortOrder` sont des attributs de
 *    curation de l'org. Le filtrage marketplace est fait via les query
 *    params (`isPublished`, `isFeatured`) du schéma unifié.
 *
 * ⚠️ **`PATCH ... /marketplace/feature` et `POST ... /marketplace/unpublish` —
 *    segment `/marketplace/` CONSERVÉ** — ces endpoints expriment une
 *    **action spécifique sur le côté marketplace** de l'org :
 *      - `feature` → touche `isFeatured`/`sortOrder` (curation éditoriale) ;
 *      - `unpublish` → touche `isMarketplacePublic` (retrait marketplace
 *        avec motif de conformité).
 *    Le préfixe `/marketplace/` clarifie sémantiquement que ces actions
 *    affectent la visibilité de l'org dans la marketplace publique — PAS
 *    son profil fiscal ni ses memberships. Alternative rejetée :
 *    `/v1/platform/organizations/:id/feature` (ambigu — feature quoi ?
 *    l'org elle-même ?). Le segment `/marketplace/` désambiguïse.
 *
 * ⚠️ **Contrôleur plateforme, PAS org-scoped** :
 *    - `SessionGuard` (global) pose `ctx.userId`.
 *    - `OrganizationGuard` (global) est **no-op** (pas de
 *      `:organizationId` dans le path) → `ctx.organizationId = null`,
 *      `ctx.membershipId = null`.
 *    - `PlatformRoleGuard` (**local `@UseGuards`**) vérifie que
 *      l'utilisateur possède au moins un rôle `platform` actif
 *      (`platform_admin`, `support_agent`, `rules_validator`, etc.).
 *    - `PermissionsGuard` (global) est **no-op** car
 *      `ctx.membershipId = null` → le `@RequirePermission(...)` est
 *      **documentaire uniquement** (OpenAPI). L'enforcement réel passe
 *      par `PlatformRoleGuard`.
 *
 * ⚠️ **Permissions multiples — `@RequirePermission` accepte N codes**
 *    (sémantique **AND** — tous requis). Les permissions déclarées par
 *    ce controller :
 *
 *    | Méthode | Permissions requises | Justification |
 *    |---|---|---|
 *    | `list` | `platform.manage_users` **+** `platform.manage_marketplace` | L'endpoint unifié accepte les filtres FISCAUX (`kind`, `verificationStatus`) ET les filtres de CURATION (`isPublished`, `isFeatured`). L'accès doit couvrir les deux usages. |
 *    | `updateFeature` | `platform.manage_marketplace` | Curation éditoriale uniquement. |
 *    | `forceUnpublish` | `platform.manage_marketplace` | Retrait marketplace (curation + conformité). |
 *
 *    ⚠️ **`platform_admin` a TOUTES ces permissions** par défaut (seed
 *    `role_permissions`). Un futur rôle « modérateur éditorial » pourrait
 *    avoir uniquement `platform.manage_marketplace` (sans
 *    `platform.manage_users`) → il accéderait à `feature` et
 *    `unpublish`, mais pas à `list` (qui nécessite les deux). Ce
 *    découplage permet une séparation des pouvoirs fiscale vs curation.
 *
 *    ⚠️ **Alternative rejetée — `RequireAnyPermission` (OR sémantique)** —
 *    non implémentée. Si un jour un rôle hybride « curateur » doit lister
 *    SANS avoir accès aux données fiscales, on ajoutera un décorateur
 *    distinct + un décorateur HTTP par variante. Pas dans le périmètre V1.
 *
 * ⚠️ **Pas de préfixe `v1/` dans `@Controller(...)`** — le `main.ts`
 *    ajoute le préfixe global `/v1`. La route effective est bien
 *    `/v1/platform/organizations`.
 *
 * ⚠️ **Aucun `@Public()`** — la plateforme exige une session valide
 *    (`SessionGuard` global) + un rôle plateforme actif
 *    (`PlatformRoleGuard` local).
 *
 * ⚠️ **Routes SENSIBLES — accès global sans RLS tenant** :
 *    - `list` — retourne TOUTES les orgs de la plateforme (les admins
 *      voient tout, y compris les orgs dont ils ne sont pas membres).
 *    - `updateFeature`/`forceUnpublish` — modifient l'état de n'importe
 *      quelle org, même sans y être membre.
 *    `PlatformRoleGuard` est **OBLIGATOIRE** sur toutes les routes de ce
 *    controller (décorateur `@UseGuards(PlatformRoleGuard)` au niveau
 *    classe).
 *
 * ⚠️ **Idempotence des mutations** — les endpoints `updateFeature` et
 *    `forceUnpublish` sont **idempotents** (no-op 200 sur état identique).
 *    L'audit (`audit_events`) est écrit QUAND MÊME — utile pour tracer
 *    les tentatives répétées d'un admin compromis. Aucun code `409`
 *    n'est émis sur ces endpoints (contrairement aux créations avec
 *    conflit d'unicité).
 *
 * ⚠️ **`forceUnpublish` retourne `200 OK`** (pas `201 Created`) — c'est
 *    une action idempotente qui retourne l'état final de l'org, pas une
 *    création de ressource. `@HttpCode(HttpStatus.OK)` explicite.
 *
 * ⚠️ **Codes d'erreur stables** (RFC 7807-like) émis par le service :
 *    - `marketplace.organization_not_found` (404) — org absente
 *      (findById retourne null OU updateFeature/setMarketplacePublished
 *      retourne null — race condition).
 *    - `organizations.not_found` (404) — jamais utilisé ici (réservé
 *      au côté admin org).
 *    - Aucun `400` de validation — c'est `ZodValidationPipe` qui rejette
 *      le body/query avant le controller (`VALIDATION_ERROR`).
 *    - Aucun `409` — les mutations sont idempotentes.
 *
 * ⚠️ **Pas de `DELETE` sur ce controller** — la suppression (soft-close
 *    terminal) est une action admin org (`DELETE /v1/organizations/:id`,
 *    `ORGANIZATION_UPDATE`). Un admin plateforme qui veut retirer une
 *    org de la marketplace utilise `forceUnpublish` (réversible — l'org
 *    peut re-publier). La fermeture définitive d'une org plateforme
 *    relèverait d'un endpoint séparé hors périmètre V1.
 *
 * Dépend de :
 *   - `./organizations.service.ts` (`list`, `updateFeature`,
 *     `forceUnpublish`)
 *   - `./organizations.dto.ts`
 *     (`ListOrganizationsQuerySchema`, `ListOrganizationsResponseDto`,
 *      `ListOrganizationsQueryDto`, `ListOrganizationsQuery`,
 *      `UpdateFeatureSchema`, `UpdateFeatureRequest`, `UpdateFeatureDto`,
 *      `ForceUnpublishSchema`, `ForceUnpublishRequest`,
 *      `ForceUnpublishDto`, `PlatformOrgIdParamSchema`,
 *      `PlatformOrgIdParam`, `OrganizationResponse`)
 *   - `../organizations.permissions.ts` (`ORGANIZATIONS_PERMISSIONS`)
 *   - `apps/api/src/common/guards/platform-role.guard.ts` (guard local)
 *   - `apps/api/src/common/decorators/current-context.decorator.ts`
 *     (`RequestContext`)
 *   - `apps/api/src/common/decorators/require-permission.decorator.ts`
 *   - `apps/api/src/common/pipes/zod-validation.pipe.ts`
 *
 * Ressources DB touchées : `organizations` (via le service → repo).
 *
 * Migrations d'origine :
 *   - `0003_organizations_access`
 *   - `0024_organization_marketplace`
 */

import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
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

import { CurrentContext } from '../../../common/decorators/current-context.decorator';
import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PlatformRoleGuard } from '../../../common/guards/platform-role.guard';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import { ORGANIZATIONS_PERMISSIONS } from '../organizations.permissions';
import {
  ForceUnpublishRequest,
  ForceUnpublishSchema,
  ListOrganizationsQueryDto,
  ListOrganizationsQuerySchema,
  ListOrganizationsResponseDto,
  OrganizationResponse,
  UpdateFeatureRequest,
  UpdateFeatureSchema,
  type ForceUnpublishDto,
  type ListOrganizationsQuery,
  type UpdateFeatureDto,
} from './organizations.dto';
import { OrganizationsService } from './organizations.service';

// ══════════════════════════════════════════════════════════════════════════════
// CONTROLLER
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Contrôleur HTTP plateforme d'administration des organisations.
 *
 * ⚠️ **Toutes les routes exigent** :
 *    - une session valide (`SessionGuard` global) ;
 *    - un rôle plateforme actif (`PlatformRoleGuard` local — posé au
 *      niveau classe via `@UseGuards(PlatformRoleGuard)`).
 *
 * ⚠️ **`PermissionsGuard` est no-op** sur ce controller — `ctx.membershipId`
 *    est `null` (pas d'org context). Les `@RequirePermission(...)` sont
 *    **documentaires** (Swagger/OpenAPI) et servent de référence pour
 *    les audits de sécurité — l'enforcement réel passe par
 *    `PlatformRoleGuard`.
 *
 * ⚠️ **Accès global sans RLS tenant** — toutes les requêtes du service
 *    sous-jacent bypassent la RLS (le contexte a `organizationIds: []`
 *    et un flag plateforme activé par `TenantContextRunner`). Un
 *    `PlatformRoleGuard` défaillant = faille critique.
 */
@ApiTags('platform/organizations')
@ApiCookieAuth('sessionCookie')
@Controller('platform/organizations')
@UseGuards(PlatformRoleGuard)
export class PlatformOrganizationsController {
  constructor(private readonly svc: OrganizationsService) {}

  // ══════════════════════════════════════════════════════════════════════════
  // LIST — GET /v1/platform/organizations
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Liste paginée de **toutes** les organisations de la plateforme.
   *
   * ⚠️ **Endpoint UNIFIÉ** — remplace les anciens :
   *    - `GET /v1/platform/organizations` (listing fiscal) ;
   *    - `GET /v1/platform/marketplace` (listing curation).
   *    Un seul schéma de query (`ListOrganizationsQuerySchema`) couvre
   *    les deux usages via des filtres optionnels :
   *
   *    **Filtres FISCAUX** (audit OHADA) :
   *      - `kind` — `individual` / `legal_entity` ;
   *      - `verificationStatus` — `to_complete` / `verified` / etc. ;
   *      - `countryCode` — ISO 3166-1 alpha-2 ;
   *      - `q` — ILIKE sur `legalName`, `tradeName`, `sector`.
   *
   *    **Filtres de CURATION** (marketplace) :
   *      - `isPublished` — org publiée dans la marketplace ? ;
   *      - `isFeatured` — org mise en avant ? ;
   *      - `q` — ILIKE sur `displayName` (COALESCE), `legalName`,
   *        `tradeName`, `slug` (recherche par URL publique).
   *
   *    **Filtres COMMUNS** :
   *      - `includeClosed` — inclut les orgs fermées (défaut `false`) ;
   *      - `cursor` — curseur keyset base64url ;
   *      - `limit` — 1..200 (défaut 50).
   *
   * ⚠️ **Permissions requises** : `platform.manage_users` **ET**
   *    `platform.manage_marketplace` (AND sémantique). Justification :
   *    l'endpoint expose les deux types de filtres. Un futur rôle
   *    « curateur » (sans `manage_users`) ne pourrait pas lister —
   *    l'UI masquerait les filtres fiscaux pour ce rôle.
   *
   * ⚠️ **Pagination keyset `(created_at DESC, id DESC)`** — les orgs
   *    les plus récentes en premier (queue de modération). Le curseur
   *    est opaque (`nextCursor` dans la réponse). **Pas d'OFFSET** —
   *    stable même sous mutations concurrentes.
   *
   * ⚠️ **`includeClosed`** — par défaut `false`, exclut les orgs
   *    fermées (`closed_at IS NULL`). Un audit passe `true` pour voir
   *    l'historique complet.
   *
   * @param ctx   Contexte requête posé par `SessionGuard` +
   *              `PlatformRoleGuard` (`organizationId: null`,
   *              `membershipId: null`, `userId` valide).
   * @param query Filtres + pagination validés par `ZodValidationPipe`.
   * @returns     `{ items, nextCursor }` — `nextCursor` null si
   *              dernière page.
   *
   * @throws `ForbiddenException` (403, `PlatformRoleGuard`) — aucun
   *         rôle plateforme actif (émis AVANT le handler, non propagé
   *         par le controller).
   */
  @Get()
  @RequirePermission(
    ORGANIZATIONS_PERMISSIONS.PLATFORM_MANAGE_USERS,
    ORGANIZATIONS_PERMISSIONS.PLATFORM_MANAGE_MARKETPLACE,
  )
  @ApiOperation({
    summary: 'Liste globale des organisations (admin plateforme)',
    description:
      'Retourne toutes les organisations de la plateforme avec filtres ' +
      'fiscaux (kind, verificationStatus, countryCode) ET filtres de ' +
      'curation (isPublished, isFeatured) + pagination keyset. Réservé ' +
      'aux rôles plateforme actifs disposant de `platform.manage_users` ' +
      'ET `platform.manage_marketplace`.',
  })
  @ApiQuery({ type: ListOrganizationsQueryDto })
  @ApiResponse({
    status: 200,
    type: ListOrganizationsResponseDto,
    description: 'Liste paginée',
  })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({
    status: 403,
    description: 'Aucun rôle plateforme actif',
  })
  async list(
    @CurrentContext() ctx: RequestContext,
    @Query(new ZodValidationPipe(ListOrganizationsQuerySchema))
    query: ListOrganizationsQuery,
  ): Promise<ListOrganizationsResponseDto> {
    return this.svc.list(ctx, query);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // UPDATE FEATURE — PATCH /v1/platform/organizations/:id/marketplace/feature
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Met à jour la **curation éditoriale** d'une organisation
   * (`isFeatured` et/ou `sortOrder`).
   *
   * ⚠️ **Segment `/marketplace/` explicite** — cet endpoint exprime une
   *    action sur le **côté marketplace** de l'org (curation éditoriale),
   *    PAS une modification de son profil fiscal ni de ses memberships.
   *    Le path désambiguïse : `/v1/platform/organizations/:id/marketplace/feature`
   *    ≠ `/v1/platform/organizations/:id/feature` (ambigu).
   *
   * ⚠️ **Scope plateforme** — un org admin ne peut PAS s'auto-promouvoir
   *    (séparation des pouvoirs, miroir du modèle « featured apps » App
   *    Store / Play Store). La curation est contrôlée EXCLUSIVEMENT par
   *    la plateforme.
   *
   * ⚠️ **Body `{ isFeatured?, sortOrder? }`** — au moins UN champ requis
   *    (`UpdateFeatureSchema.refine()`). Un body `{}` est rejeté avec
   *    `400 VALIDATION_ERROR` par `ZodValidationPipe` AVANT le controller.
   *
   *    - `isFeatured: boolean` — mise en avant en tête de liste
   *      marketplace.
   *    - `sortOrder: number` (0..32767) — ordre fin dans le groupe
   *      `isFeatured` correspondant. Combinaison avec `isFeatured DESC` :
   *      featured d'abord (triés par `sortOrder` asc), puis non-featured
   *      (triés par `sortOrder` asc).
   *
   * ⚠️ **Fonctionne sur org non publiée / fermée** — les flags sont
   *    stockés et prennent effet à la prochaine publication. Un admin
   *    peut préparer la curation en amont.
   *
   *    ⚠️ **Fermée** : le repo `updateFeature` refuse les orgs fermées
   *    (`WHERE closed_at IS NULL`) → 404. Comportement volontaire
   *    (cohérent avec `update`/`updateBranding`/`setMarketplacePublished`).
   *    Pour featurer une org fermée, la rouvrir d'abord (pas supporté
   *    V1).
   *
   * ⚠️ **Idempotent** — `PATCH` sur une org déjà dans le même état
   *    retourne 200 no-op. L'audit (`marketplace.organization_featured`)
   *    est écrit QUAND MÊME (tentative tracée, état `previous` capturé
   *    par le service).
   *
   * ⚠️ **Permissions requises** : `platform.manage_marketplace`
   *    uniquement. Un futur rôle « curateur » pourrait avoir cette
   *    permission sans `platform.manage_users` → il pourrait featurer
   *    mais pas lister toutes les orgs (mode dégradé).
   *
   * @param ctx  Contexte requête (`organizationId: null`, `membershipId:
   *             null`, `userId` valide).
   * @param id   UUID de l'organisation cible (validé par
   *             `ParseUUIDPipe` — 400 `BadRequestException` si mal
   *             formé, émis AVANT le handler).
   * @param dto  Body validé par `UpdateFeatureSchema` — au moins un
   *             champ requis.
   * @returns    L'organisation mise à jour (DTO admin complet
   *             `OrganizationResponse`, 40+ champs).
   *
   * @throws `NotFoundException` (404, `marketplace.organization_not_found`)
   *         si l'org est introuvable / fermée.
   * @throws `ForbiddenException` (403) — aucun rôle plateforme actif
   *         (avant le handler).
   * @throws `BadRequestException` (400) — body invalide (avant le
   *         handler via Zod) OU UUID mal formé (avant le handler via
   *         `ParseUUIDPipe`).
   */
  @Patch(':id/marketplace/feature')
  @RequirePermission(ORGANIZATIONS_PERMISSIONS.PLATFORM_MANAGE_MARKETPLACE)
  @ApiOperation({
    summary: "Met à jour la curation éditoriale d'une organisation",
    description:
      "Met à jour `isFeatured` et/ou `sortOrder` d'une organisation. " +
      'Réservé aux rôles plateforme disposant de ' +
      '`platform.manage_marketplace`. Fonctionne sur org non publiée / ' +
      'fermée (flags stockés, effet à la prochaine publication). ' +
      'Idempotent — no-op 200 sur état identique, audit écrit quand même.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: "UUID de l'organisation cible",
    example: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  })
  @ApiBody({ type: UpdateFeatureRequest })
  @ApiResponse({
    status: 200,
    type: OrganizationResponse,
    description: 'Organisation mise à jour (DTO admin complet)',
  })
  @ApiResponse({
    status: 400,
    description: 'Body invalide (aucun champ fourni) OU UUID mal formé',
  })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({
    status: 403,
    description: 'Aucun rôle plateforme actif',
  })
  @ApiResponse({
    status: 404,
    description:
      'Organisation introuvable (ou fermée) — code ' +
      '`marketplace.organization_not_found`',
  })
  async updateFeature(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateFeatureSchema))
    dto: UpdateFeatureDto,
  ): Promise<OrganizationResponse> {
    return this.svc.updateFeature(ctx, id, dto);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // FORCE UNPUBLISH — POST /v1/platform/organizations/:id/marketplace/unpublish
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Retire une organisation de la marketplace publique (avec **motif
   * obligatoire** pour l'audit conformité).
   *
   * ⚠️ **Segment `/marketplace/` explicite** — cet endpoint exprime une
   *    action sur le **côté marketplace** de l'org (retrait forcé), PAS
   *    une suppression définitive (`DELETE /v1/organizations/:id` est
   *    une action admin org, terminale). Le retrait forcé est
   *    **RÉVERSIBLE** — l'org peut re-publier avec le même slug (via
   *    `POST /v1/organizations/:id/marketplace/publish` par son admin
   *    ou une future réactivation plateforme).
   *
   * ⚠️ **Motif OBLIGATOIRE** (`reason`) — 3–500 chars après trim. Un
   *    admin plateforme ne peut PAS retirer une org sans documenter la
   *    décision (contenu illicite, fraude, décision légale). Le motif
   *    est tracé dans `audit_events.metadata.reason` par le service.
   *
   * ⚠️ **Body `{ reason: string }`** — validé par
   *    `ForceUnpublishSchema`. Un body manquant ou `reason` invalide
   *    est rejeté avec `400 VALIDATION_ERROR` AVANT le controller.
   *
   * ⚠️ **Slug NON effacé** — `organizations.slug` reste en base. L'org
   *    peut re-publier avec le même slug. Le slug reste RÉSERVÉ (index
   *    partiel `slug IS NOT NULL`) — aucune autre org ne peut le
   *    prendre tant que l'org n'est pas fermée.
   *
   * ⚠️ **Curation préservée** — `isFeatured` et `sortOrder` ne sont
   *    PAS touchés. Si l'org re-publie, elle retrouve son état de
   *    curation (featured, ordre).
   *
   * ⚠️ **Idempotent** — `POST /unpublish` sur une org déjà unpublished
   *    → no-op 200. L'audit (`marketplace.organization_force_unpublished`)
   *    est écrit QUAND MÊME (motif tracé, `wasPublished: false`
   *    reflète l'état AVANT mutation). Utile pour détecter les
   *    tentatives répétées d'un admin compromis.
   *
   * ⚠️ **Retourne `200 OK`** (pas `201 Created`) — c'est une action
   *    idempotente qui retourne l'état final de l'org, pas une création
   *    de ressource. `@HttpCode(HttpStatus.OK)` explicite.
   *
   * ⚠️ **Permissions requises** : `platform.manage_marketplace`
   *    uniquement. Le retrait forcé est une action de modération
   *    marketplace — un futur rôle « modérateur conformité » pourrait
   *    avoir cette permission sans `platform.manage_users`.
   *
   * @param ctx  Contexte requête (`organizationId: null`, `membershipId:
   *             null`, `userId` valide).
   * @param id   UUID de l'organisation cible (validé par
   *             `ParseUUIDPipe` — 400 `BadRequestException` si mal
   *             formé, émis AVANT le handler).
   * @param dto  Body validé par `ForceUnpublishSchema` — `reason`
   *             obligatoire (3..500 chars).
   * @returns    L'organisation retirée (DTO admin complet
   *             `OrganizationResponse`, `isMarketplacePublic: false`).
   *
   * @throws `NotFoundException` (404, `marketplace.organization_not_found`)
   *         si l'org est introuvable / fermée.
   * @throws `ForbiddenException` (403) — aucun rôle plateforme actif
   *         (avant le handler).
   * @throws `BadRequestException` (400) — body invalide (avant le
   *         handler via Zod) OU UUID mal formé (avant le handler via
   *         `ParseUUIDPipe`).
   */
  @Post(':id/marketplace/unpublish')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(ORGANIZATIONS_PERMISSIONS.PLATFORM_MANAGE_MARKETPLACE)
  @ApiOperation({
    summary:
      'Retire une organisation de la marketplace (force unpublish, motif obligatoire)',
    description:
      'Retire une organisation de la marketplace publique avec un motif ' +
      "obligatoire tracé dans l'audit. Action RÉVERSIBLE (slug conservé, " +
      "l'org peut re-publier). Idempotent — no-op 200 sur org déjà " +
      'dépubliée, audit écrit quand même. Réservé aux rôles plateforme ' +
      'disposant de `platform.manage_marketplace`.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: "UUID de l'organisation cible",
    example: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  })
  @ApiBody({ type: ForceUnpublishRequest })
  @ApiResponse({
    status: 200,
    type: OrganizationResponse,
    description:
      'Organisation retirée (DTO admin complet, `isMarketplacePublic: false`)',
  })
  @ApiResponse({
    status: 400,
    description:
      'Body invalide (motif manquant ou trop court/long) OU UUID mal formé',
  })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({
    status: 403,
    description: 'Aucun rôle plateforme actif',
  })
  @ApiResponse({
    status: 404,
    description:
      'Organisation introuvable (ou fermée) — code ' +
      '`marketplace.organization_not_found`',
  })
  async forceUnpublish(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ForceUnpublishSchema))
    dto: ForceUnpublishDto,
  ): Promise<OrganizationResponse> {
    return this.svc.forceUnpublish(ctx, id, dto);
  }
}
