/**
 * Rôle : Contrôleur HTTP d'administration d'une organisation, sous
 * `organizations/:organizationId` (le préfixe global `v1` est posé par
 * `main.ts` → routes effectives `/v1/organizations/:organizationId/...`).
 *
 * ⚠️ **Contrôleur org-scoped** — chaque méthode est protégée par :
 *    - `SessionGuard` (global) — pose `ctx.userId` + `ctx.user`
 *    - `OrganizationGuard` (global) — résout `:organizationId`, vérifie
 *      l'appartenance active, pose `ctx.organizationId` +
 *      `ctx.organizationIds` + `ctx.membershipId`
 *    - `PermissionsGuard` (global) — lit `@RequirePermission(...)` et
 *      vérifie que le membre possède la permission via
 *      `v_user_effective_permissions`
 *
 *
 * ⚠️ **Pas de `create` ici** — la création d'organisation est orchestrée
 *    par `CreateOrganizationUseCase` (transaction org + fiscal_year
 *    initial) et exposée via `POST /v1/organizations` (contrôleur
 *    séparé `organizations-create.controller.ts` à venir).
 *
 * ⚠️ **Pas de `list` admin ici** — `GET /v1/organizations` (liste
 *    toutes les orgs) est une route **plateforme** protégée par
 *    `PlatformRoleGuard` — elle vivra dans un contrôleur séparé
 *    (`platform-organizations.controller.ts` à venir). Exposer `list`
 *    ici la rendrait accessible à tout membre staff, ce qui fuiterait
 *    la liste de toutes les orgs de la plateforme.
 *
 * ⚠️ **Pas de `findBySlug` ici** — la résolution par slug est publique
 *    (marketplace) et vit dans `marketplace.controller.ts`. Exposer
 *    `findBySlug` ici la rendrait dépendante d'une session, cassant
 *    l'usage public.
 *
 * ⚠️ **Pas de `DELETE /:organizationId` (soft close)** — le service
 *    n'expose pas de méthode `close()` en Vague 3 (`UpdateOrganizationDto`
 *    ne contient pas `closedAt`). Un futur endpoint `DELETE` nécessitera
 *    une méthode `softClose()` côté service + un champ `closedAt`
 *    exposé dans un DTO dédié. Noté en TODO pour Vague 3-bis.
 *
 * ⚠️ **POST /publish** — bascule la visibilité marketplace. Retourne
 *    **200 OK** (pas 201) : c'est une **transition d'état** (publish
 *    true/false), pas une création de ressource. Un `POST` avec
 *    `HttpStatus.CREATED` par défaut induirait le frontend en erreur.
 *
 * ⚠️ **Validation body** : chaque `@Body()` est validé par
 *    `ZodValidationPipe(...)` qui rejette les champs inconnus
 *    (`.strict()`) avec 400. Le `RequestContext` est injecté par
 *    `@CurrentContext()` (décorateur custom).
 *
 * Dépend de :
 *   - `./organizations.service.ts`
 *   - `./organizations.dto.ts` (schémas Zod + classes OpenAPI)
 *   - `../organizations.permissions.ts` (constantes `@RequirePermission`)
 *   - `apps/api/src/common/decorators/current-context.decorator.ts`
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
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBody,
  ApiCookieAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { CurrentContext } from '../../../common/decorators/current-context.decorator';
import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import { ORGANIZATIONS_PERMISSIONS } from '../organizations.permissions';
import {
  OrganizationResponse,
  CreateOrganizationResponse,
  PublishOrganizationRequest,
  PublishOrganizationSchema,
  SoftCloseOrganizationRequest,
  SoftCloseOrganizationSchema,
  UpdateOrganizationBrandingRequest,
  UpdateOrganizationBrandingSchema,
  UpdateOrganizationRequest,
  UpdateOrganizationSchema,
  type PublishOrganizationDto,
  type UpdateOrganizationBrandingDto,
  type UpdateOrganizationDto,
  type SoftCloseOrganizationDto,
  type CreateOrganizationDto,
  CreateOrganizationSchema,
  CreateOrganizationRequest,
} from './organizations.dto';
import { OrganizationsService } from './organizations.service';
import { CreateOrganizationUseCase } from '../use-cases/create-organization.use-case';

/**
 * Contrôleur HTTP d'administration d'une organisation.
 *
 * Toutes les routes sont org-scoped (`:organizationId` dans le path) et
 * protégées par les 3 guards globaux (Session + Organization + Permissions).
 */
@ApiTags('organizations')
@ApiCookieAuth('sessionCookie')
@Controller('organizations')
export class OrganizationsController {
  constructor(
    private readonly svc: OrganizationsService,
    private readonly createOrg: CreateOrganizationUseCase,
  ) {}

  // ══════════════════════════════════════════════════════════════════════════
  // POST /v1/organizations — création
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Crée une organisation contribuable (bootstrap du tout premier espace
   * de travail d'un utilisateur).
   *
   * Orchestré par `CreateOrganizationUseCase` (Vague 4) :
   *   1. Vérifie que `ctx.userId` correspond à un utilisateur existant
   *      (`UsersRepository.findById`).
   *   2. INSERT `organizations` avec `created_by = ctx.userId`
   *      (RLS `created_by = app.user_id()`).
   *   3. Optionnellement INSERT `fiscal_years` (exercice courant) —
   *      contrôlé par `createDefaultFiscalYear` (défaut `true`).
   *
   * ⚠️ **Aucune permission requise** — un utilisateur authentifié peut
   *    créer sa propre organisation. `PermissionsGuard` est **no-op**
   *    sur cette route (`ctx.membershipId = null` — pas de
   *    `:organizationId` dans le path). Le seul guard actif est
   *    `SessionGuard` (global) qui pose `ctx.userId`.
   *
   * ⚠️ **`createDefaultFiscalYear`** (défaut `true` via Zod) — crée
   *    l'exercice fiscal de l'année courante `[YYYY-01-01,
   *    (YYYY+1)-01-01)` avec label = `YYYY`. Passer `false` pour un
   *    bootstrap « coquille vide » (migration, setup manuel via l'UI).
   *
   * ⚠️ **Champs immuables après création** : `kind`, `countryCode`,
   *    `baseCurrency`. Toute tentative de modification ultérieure via
   *    `PATCH /:organizationId` sera rejetée par la whitelist
   *    `PROFILE_COLUMNS` du repo.
   *
   * ⚠️ **Réponse 201 Created** (défaut POST) avec
   *    `CreateOrganizationResponse` — contient `organization` (row
   *    complète mappée) + `fiscalYear` (null si `createDefaultFiscalYear
   *    = false`).
   *
   * @param ctx  Contexte tenant — `userId` requis (SessionGuard)
   * @param body Champs validés par `ZodValidationPipe`
   * @returns `{ organization, fiscalYear }` — `fiscalYear` peut être `null`
   *
   * @throws UnauthorizedException (401) si `ctx.userId` absent
   *         (SessionGuard manquant — bug de câblage)
   * @throws BadRequestException (400) si le body est invalide
   *         (champ inconnu, `kind` hors enum, `countryCode` invalide,
   *         `baseCurrency` hors ISO 4217, etc.)
   */
  @Post()
  @ApiOperation({
    summary: 'Créer une organisation',
    description:
      'Crée une organisation contribuable et optionnellement un ' +
      'exercice fiscal initial pour l’année courante. Aucune permission ' +
      'requise — tout utilisateur authentifié peut créer sa propre ' +
      'organisation (il en devient propriétaire).',
  })
  @ApiBody({ type: CreateOrganizationRequest })
  @ApiResponse({
    status: 201,
    type: CreateOrganizationResponse,
    description: 'Organisation créée (et exercice fiscal si demandé)',
  })
  @ApiResponse({
    status: 400,
    description: 'Body invalide (champ inconnu ou contrainte violée)',
  })
  @ApiResponse({
    status: 401,
    description: 'Session absente ou expirée',
  })
  async create(
    @CurrentContext() ctx: RequestContext,
    @Body(new ZodValidationPipe(CreateOrganizationSchema))
    body: CreateOrganizationDto,
  ): Promise<CreateOrganizationResponse> {
    return this.createOrg.execute(ctx, body);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // GET /v1/organizations/:organizationId — lecture
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Retourne le profil complet d'une organisation.
   *
   * RLS : la policy `organizations_org_isolation` filtre par
   * `id = ANY(app_organization_ids())` — un user ne voit que les orgs
   * où il est membre. Une org inconnue / hors périmètre → 404 (pas 403,
   * pour ne pas révéler l'existence).
   *
   * @param ctx              Contexte tenant posé par `OrganizationGuard`
   *                         (`userId`, `organizationId`, `membershipId`)
   * @param organizationId   UUID extrait du path
   * @returns Le DTO complet (toutes les colonnes de `organizations`)
   *
   * @throws NotFoundException (404) si l'org est introuvable, fermée,
   *         ou hors du périmètre RLS
   */
  @Get(':organizationId')
  @RequirePermission(ORGANIZATIONS_PERMISSIONS.ORGANIZATION_READ)
  @ApiOperation({
    summary: 'Détail d’une organisation',
    description:
      'Retourne le profil complet de l’organisation identifiée par ' +
      '`:organizationId` (profil fiscal + branding + marketplace). ' +
      'Un user ne peut lire que les organisations dont il est membre.',
  })
  @ApiParam({
    name: 'organizationId',
    format: 'uuid',
    description: 'UUID de l’organisation',
  })
  @ApiResponse({
    status: 200,
    type: OrganizationResponse,
    description: 'Organisation retournée',
  })
  @ApiResponse({
    status: 401,
    description: 'Session absente ou expirée',
  })
  @ApiResponse({
    status: 403,
    description: 'Permission `organization.read` absente',
  })
  @ApiResponse({
    status: 404,
    description: 'Organisation introuvable ou hors périmètre',
  })
  async findById(
    @CurrentContext() ctx: RequestContext,
    @Param('organizationId') organizationId: string,
  ): Promise<OrganizationResponse> {
    return this.svc.findById(ctx, organizationId);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // PATCH /v1/organizations/:organizationId — profil fiscal
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Patch partiel du profil fiscal (whitelist stricte côté repo).
   *
   * Champs modifiables (`UpdateOrganizationSchema` — `.strict()`) :
   * `legalName`, `tradeName`, `sector`, `region`, `city`, `address`,
   * `fiscalYearStartMonth`, `requireDeclarationReview`,
   * `taxAuthorityId`, `taxCentreId`.
   *
   * ⚠️ **Immuables après création** : `kind`, `countryCode`,
   *    `baseCurrency`. Ces champs sont silencieusement ignorés par le
   *    repo (whitelist `PROFILE_COLUMNS`) — mais le schéma Zod les
   *    rejette en amont (`.strict()`) → 400 si présents dans le body.
   *
   * @param ctx              Contexte tenant posé par `OrganizationGuard`
   * @param organizationId   UUID du path
   * @param body             Champs validés par `ZodValidationPipe`
   * @returns Le DTO mis à jour
   *
   * @throws BadRequestException (400) si le body contient un champ
   *         inconnu ou viole une contrainte Zod
   * @throws NotFoundException (404) si l'org est introuvable ou fermée
   */
  @Patch(':organizationId')
  @RequirePermission(ORGANIZATIONS_PERMISSIONS.ORGANIZATION_UPDATE)
  @ApiOperation({
    summary: 'Mise à jour partielle du profil fiscal',
    description:
      'Met à jour les champs du profil fiscal modifiables. Les champs ' +
      '`kind`, `countryCode` et `baseCurrency` sont immuables après ' +
      'création et rejetés par le schéma Zod.',
  })
  @ApiParam({
    name: 'organizationId',
    format: 'uuid',
    description: 'UUID de l’organisation',
  })
  @ApiBody({ type: UpdateOrganizationRequest })
  @ApiResponse({
    status: 200,
    type: OrganizationResponse,
    description: 'Organisation mise à jour',
  })
  @ApiResponse({
    status: 400,
    description: 'Body invalide (champ inconnu ou contrainte violée)',
  })
  @ApiResponse({
    status: 401,
    description: 'Session absente ou expirée',
  })
  @ApiResponse({
    status: 403,
    description: 'Permission `organization.update` absente',
  })
  @ApiResponse({
    status: 404,
    description: 'Organisation introuvable ou fermée',
  })
  async update(
    @CurrentContext() ctx: RequestContext,
    @Param('organizationId') organizationId: string,
    @Body(new ZodValidationPipe(UpdateOrganizationSchema))
    body: UpdateOrganizationDto,
  ): Promise<OrganizationResponse> {
    return this.svc.update(ctx, organizationId, body);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // PATCH /v1/organizations/:organizationId/branding — branding visuel
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Patch partiel du branding (logo, cover, thème JSONB, hero de
   * connexion, slug).
   *
   * Champs modifiables (`UpdateOrganizationBrandingSchema` — `.strict()`) :
   * `slug`, `logoUrl`, `coverUrl`, `websiteUrl`, `contactEmail`,
   * `contactPhone`, `shortDescription`, `longDescription`,
   * `loginHeroText`, `loginBackgroundUrl`, `theme`.
   *
   * ⚠️ **Fail-fast `slug=null`** : interdite si l'org est publiée
   *    (CHECK DB `organizations_public_needs_slug`). Le service renvoie
   *    **400 explicite** plutôt qu'un 500 CHECK DB cryptique.
   *
   * ⚠️ **Conflit slug** : si le nouveau slug est déjà pris par une
   *    autre org active → SQLSTATE 23505 → **409 Conflict** via le
   *    filtre global.
   *
   * @throws BadRequestException (400) si `slug=null` sur org publiée,
   *         ou body invalide
   * @throws ConflictException (409) si `slug` déjà pris
   * @throws NotFoundException (404) si l'org est introuvable ou fermée
   */
  @Patch(':organizationId/branding')
  @RequirePermission(ORGANIZATIONS_PERMISSIONS.ORGANIZATION_UPDATE)
  @ApiOperation({
    summary: 'Mise à jour du branding et de la marketplace',
    description:
      'Met à jour les champs de branding (logo, cover, thème, hero de ' +
      'connexion) et le slug URL-safe. Publier/dépublier se fait via ' +
      '`POST /:organizationId/publish`.',
  })
  @ApiParam({
    name: 'organizationId',
    format: 'uuid',
    description: 'UUID de l’organisation',
  })
  @ApiBody({ type: UpdateOrganizationBrandingRequest })
  @ApiResponse({
    status: 200,
    type: OrganizationResponse,
    description: 'Branding mis à jour',
  })
  @ApiResponse({
    status: 400,
    description:
      'Body invalide OU tentative de retirer le slug d’une org publiée',
  })
  @ApiResponse({
    status: 401,
    description: 'Session absente ou expirée',
  })
  @ApiResponse({
    status: 403,
    description: 'Permission `organization.update` absente',
  })
  @ApiResponse({
    status: 404,
    description: 'Organisation introuvable ou fermée',
  })
  @ApiResponse({
    status: 409,
    description: 'Slug déjà utilisé par une autre organisation',
  })
  async updateBranding(
    @CurrentContext() ctx: RequestContext,
    @Param('organizationId') organizationId: string,
    @Body(new ZodValidationPipe(UpdateOrganizationBrandingSchema))
    body: UpdateOrganizationBrandingDto,
  ): Promise<OrganizationResponse> {
    return this.svc.updateBranding(ctx, organizationId, body);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // POST /v1/organizations/:organizationId/publish — marketplace
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Bascule la publication marketplace (publish / unpublish).
   *
   * Le trigger DB `organizations_marketplace_publish_guard` maintient
   * automatiquement `marketplace_published_at` :
   *   - transition `false → true` : `now()` (première publication OU
   *     republication après dépublication)
   *   - transition `true → false` : `NULL` (dépublication)
   *   - même état : inchangé (idempotence)
   *
   * ⚠️ **Fail-fast `publish=true` sans slug** : interdite
   *    (CHECK DB `organizations_public_needs_slug`). Le service renvoie
   *    **400 explicite** avec un code `organizations.slug_required_for_publish`.
   *
   * ⚠️ **`@HttpCode(200)`** : c'est une **transition d'état**, pas une
   *    création de ressource. Un 201 par défaut serait trompeur pour le
   *    frontend (pas d'`id` à récupérer, l'id est dans le path).
   *
   * @throws BadRequestException (400) si `publish=true` sans slug, ou
   *         body invalide
   * @throws NotFoundException (404) si l'org est introuvable ou fermée
   */
  @Post(':organizationId/publish')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(ORGANIZATIONS_PERMISSIONS.ORGANIZATION_UPDATE)
  @ApiOperation({
    summary: 'Publication / dépublication marketplace',
    description:
      'Bascule la visibilité de l’organisation dans la marketplace. ' +
      'La première publication positionne `marketplacePublishedAt` à ' +
      '`now()`. Un slug doit être défini au préalable via ' +
      '`PATCH /:organizationId/branding`.',
  })
  @ApiParam({
    name: 'organizationId',
    format: 'uuid',
    description: 'UUID de l’organisation',
  })
  @ApiBody({ type: PublishOrganizationRequest })
  @ApiResponse({
    status: 200,
    type: OrganizationResponse,
    description: 'Publication basculée',
  })
  @ApiResponse({
    status: 400,
    description: 'Publish=true sans slug, ou body invalide',
  })
  @ApiResponse({
    status: 401,
    description: 'Session absente ou expirée',
  })
  @ApiResponse({
    status: 403,
    description: 'Permission `organization.update` absente',
  })
  @ApiResponse({
    status: 404,
    description: 'Organisation introuvable ou fermée',
  })
  async publish(
    @CurrentContext() ctx: RequestContext,
    @Param('organizationId') organizationId: string,
    @Body(new ZodValidationPipe(PublishOrganizationSchema))
    body: PublishOrganizationDto,
  ): Promise<OrganizationResponse> {
    return this.svc.publishMarketplace(ctx, organizationId, body);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // DELETE /v1/organizations/:organizationId — soft-close
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Ferme logiquement une organisation (soft-close, terminal).
   *
   * Cascade automatique (triggers DB) :
   *   - `organization_identifiers.active = FALSE`
   *   - invitations pending révoquées (`revoked_at = now()`)
   *
   * ⚠️ **Terminal** — pas de réouverture. Une org fermée est invisible
   *    pour tous les utilisateurs (RLS filtre `closed_at IS NULL`).
   *
   * ⚠️ **Idempotent** : fermer une org déjà fermée → 404 (ne pas révéler
   *    l'état à un attaquant).
   *
   * @throws NotFoundException (404) si l'org est introuvable ou déjà fermée
   * @throws BadRequestException (400) si le body est invalide
   */
  @Delete(':organizationId')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(ORGANIZATIONS_PERMISSIONS.ORGANIZATION_UPDATE)
  @ApiOperation({
    summary: 'Fermeture logique (soft-close)',
    description:
      'Ferme définitivement l’organisation. Cascade sur les identifiants ' +
      'et les invitations pending. Aucune réouverture n’est supportée.',
  })
  @ApiParam({
    name: 'organizationId',
    format: 'uuid',
    description: 'UUID de l’organisation',
  })
  @ApiBody({ type: SoftCloseOrganizationRequest, required: false })
  @ApiResponse({
    status: 200,
    type: OrganizationResponse,
    description: 'Organisation fermée',
  })
  @ApiResponse({ status: 400, description: 'Body invalide' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({
    status: 403,
    description: 'Permission `organization.update` absente',
  })
  @ApiResponse({
    status: 404,
    description: 'Organisation introuvable ou déjà fermée',
  })
  async softClose(
    @CurrentContext() ctx: RequestContext,
    @Param('organizationId') organizationId: string,
    @Body(new ZodValidationPipe(SoftCloseOrganizationSchema))
    body: SoftCloseOrganizationDto,
  ): Promise<OrganizationResponse> {
    return this.svc.softClose(ctx, organizationId, body);
  }
}
