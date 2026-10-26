/**
 * Rôle : Contrôleur HTTP de `invitations` — self-service org-scoped sous
 * `/v1/organizations/:organizationId/invitations`.
 *
 * ⚠️ **URL à organisation obligatoire** : `:organizationId` est le
 *    périmètre. Le contrôleur réduit `ctx.organizationIds` à `[orgId]`
 *    (le guard a déjà validé que l'utilisateur en est membre), ce qui
 *    scope la RLS **et** le service à cette seule organisation.
 *
 * ⚠️ **Création via `InviteMemberUseCase`, pas via le service** : la
 *    création valide le rôle, génère le jeton HMAC, persiste et envoie la
 *    notification — c'est un flux multi-services.
 *
 * ⚠️ **Création idempotente** : `IdempotencyInterceptor` exige un header
 *    `Idempotency-Key` — protège contre les doubles clics et les retries
 *    réseau.
 *
 * Dépend de :
 *   - `apps/api/src/features/organizations/invitations/invitations.service.ts`
 *   - `apps/api/src/features/organizations/use-cases/invite-member.use-case.ts`
 *   - `apps/api/src/features/organizations/invitations/invitations.dto.ts`
 *   - `apps/api/src/common/guards/session.guard.ts`
 *   - `apps/api/src/common/guards/organization.guard.ts`
 *   - `apps/api/src/common/guards/permissions.guard.ts`
 *   - `apps/api/src/common/interceptors/idempotency.interceptor.ts`
 *   - `apps/api/src/common/decorators/current-context.decorator.ts`
 *   - `apps/api/src/common/decorators/require-permission.decorator.ts`
 *   - `apps/api/src/common/pipes/zod-validation.pipe.ts`
 *
 * Ressources DB touchées : `invitations` (via service / use-case)
 *
 * À implémenter :
 *   - `GET    /`      → liste paginée curseur
 *   - `GET    /:id`   → détail
 *   - `POST   /`      → création (idempotente, via `InviteMemberUseCase`)
 *   - `PATCH  /:id`   → mise à jour période / expiration
 *   - `DELETE /:id`   → révocation
 *
 * À respecter :
 *   - **Guards** : `SessionGuard` → `OrganizationGuard` → `PermissionsGuard`
 *     (dans cet ordre — chacun a besoin du précédent).
 *   - **Permissions** : lecture = `organization.read` ;
 *     écriture = `organization.update`. (Alternative sémantique :
 *     `members.read` / `members.manage` — remplacer ici et dans le seed
 *     si plus pertinent pour votre RBAC.)
 *   - **`ctx.userId` non-null** garanti par `SessionGuard`.
 *   - **`organizationId` non-null** garanti par `OrganizationGuard`.
 *   - **`POST` exige `Idempotency-Key`** (via `IdempotencyInterceptor`).
 *   - **Pagination** : `?limit=50&cursor=xxx` (max 200, défaut 50).
 *   - **Filtres** : `?kind=staff|customer|supplier` et
 *     `?status=pending|accepted|revoked|expired`.
 *   - **Erreurs** : `ProblemDetailsFilter` convertit `NotFoundException` /
 *     `ConflictException` en RFC 9457. Aucun message PostgreSQL brut ne
 *     remonte au client.
 *   - **Aucune logique métier** — toute règle vit dans le service ou le
 *     use-case.
 *
 * Migration d'origine : 0003_organizations_access, 0024_organization_marketplace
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
  Query,
  UseGuards,
  UseInterceptors,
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
import { IdempotencyInterceptor } from '../../../common/interceptors/idempotency.interceptor';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import { OrganizationGuard } from '../../../common/guards/organization.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { SessionGuard } from '../../../common/guards/session.guard';
import type { TenantContext } from '../../../database/tenant-context';
import {
  CreateInvitationsSchema,
  ListInvitationsQuerySchema,
  UpdateInvitationsSchema,
  type CreateInvitationsDto,
  type ListInvitationsQuery,
  type UpdateInvitationsDto,
} from './invitations.dto';
import { InvitationsService } from './invitations.service';
import { InviteMemberUseCase } from '../use-cases/invite-member.use-case';

@ApiTags('organizations/invitations')
@ApiCookieAuth('sessionCookie')
@Controller('v1/organizations/:organizationId/invitations')
@UseGuards(SessionGuard, OrganizationGuard, PermissionsGuard)
export class InvitationsController {
  constructor(
    private readonly svc: InvitationsService,
    private readonly inviteMemberUseCase: InviteMemberUseCase,
  ) {}

  // ══════════════════════════════════════════════════════════════════════════
  // GET /v1/organizations/:organizationId/invitations
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Liste paginée des invitations de l'organisation.
   *
   * ⚠️ `ctx.organizationIds` est réduit à `[organizationId]` (URL) pour
   *    scoper la RLS à cette seule organisation. Sans ce scope, un
   *    utilisateur membre de plusieurs orgs verrait les invitations de
   *    toutes ses orgs mélangées.
   */
  @Get()
  @RequirePermission('organization.read')
  @ApiOperation({
    summary: 'Lister les invitations',
    description:
      'Retourne les invitations de l’organisation, filtrées par `kind` ' +
      'et `status`. Pagination curseur (`?cursor=xxx`).',
  })
  @ApiParam({ name: 'organizationId', format: 'uuid' })
  @ApiQuery({
    name: 'kind',
    required: false,
    enum: ['staff', 'customer', 'supplier'],
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['pending', 'accepted', 'revoked', 'expired'],
  })
  @ApiQuery({ name: 'limit', required: false, example: 50 })
  @ApiQuery({ name: 'cursor', required: false, format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Liste des invitations' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({
    status: 403,
    description: 'Permission ou appartenance manquante',
  })
  async list(
    @CurrentContext() ctx: RequestContext,
    @Param('organizationId') organizationId: string,
    @Query(new ZodValidationPipe(ListInvitationsQuerySchema))
    query: ListInvitationsQuery,
  ) {
    return {
      items: await this.svc.list(this.scope(ctx, organizationId), query),
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // GET /v1/organizations/:organizationId/invitations/:id
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Détail d'une invitation. Scope la RLS à `[organizationId]` — un
   * utilisateur membre de A et B ne peut pas lire une invitation de A en
   * passant `:organizationId = B`.
   */
  @Get(':id')
  @RequirePermission('organization.read')
  @ApiOperation({ summary: 'Détail d’une invitation' })
  @ApiParam({ name: 'organizationId', format: 'uuid' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Invitation trouvée' })
  @ApiResponse({ status: 404, description: 'Invitation introuvable' })
  async get(
    @CurrentContext() ctx: RequestContext,
    @Param('organizationId') organizationId: string,
    @Param('id') id: string,
  ) {
    return this.svc.findById(this.scope(ctx, organizationId), id);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // POST /v1/organizations/:organizationId/invitations
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Crée une invitation — **idempotente** (`Idempotency-Key` requis).
   *
   * Délègue à `InviteMemberUseCase` qui :
   *   1. Valide le rôle (`staff` → rôle obligatoire, `customer/supplier` → interdit)
   *   2. Génère un jeton HMAC-SHA256 opaque
   *   3. Persiste l'invitation (`token_hash` + `expires_at`)
   *   4. Publie l'événement `invitation.created` (notification à venir)
   *
   * Retourne le jeton **en clair** — dernière et unique occasion de le
   * récupérer (le hash seul est persisté).
   */
  @Post()
  @RequirePermission('organization.update')
  @UseInterceptors(IdempotencyInterceptor)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Créer une invitation',
    description:
      'Crée une invitation (staff, client ou fournisseur). Idempotent via ' +
      'le header `Idempotency-Key`. Retourne le jeton brut (jamais persisté).',
  })
  @ApiParam({ name: 'organizationId', format: 'uuid' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['invitationKind'],
      properties: {
        invitationKind: {
          type: 'string',
          enum: ['staff', 'customer', 'supplier'],
        },
        inviteeEmail: { type: 'string', format: 'email', nullable: true },
        inviteePhone: {
          type: 'string',
          nullable: true,
          example: '+237655000000',
        },
        roleId: { type: 'string', format: 'uuid', nullable: true },
        periodFrom: { type: 'string', format: 'date', nullable: true },
        periodTo: { type: 'string', format: 'date', nullable: true },
        expiresInSeconds: { type: 'integer', minimum: 3600, maximum: 2592000 },
      },
    },
  })
  @ApiResponse({ status: 201, description: 'Invitation créée' })
  @ApiResponse({ status: 400, description: 'Payload invalide' })
  @ApiResponse({
    status: 409,
    description: 'Invitation déjà en cours pour ce contact',
  })
  async create(
    @CurrentContext() ctx: RequestContext,
    @Param('organizationId') organizationId: string,
    @Body(new ZodValidationPipe(CreateInvitationsSchema))
    body: CreateInvitationsDto,
  ) {
    return this.inviteMemberUseCase.execute(ctx, organizationId, body);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // PATCH /v1/organizations/:organizationId/invitations/:id
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Met à jour la période / l'expiration d'une invitation non consommée.
   *
   * ⚠️ `kind`, contacts et `roleId` sont **immuables**. Pour les changer :
   *    révoquer + recréer.
   */
  @Patch(':id')
  @RequirePermission('organization.update')
  @ApiOperation({
    summary: 'Mettre à jour une invitation',
    description:
      'Met à jour `periodFrom`, `periodTo` ou `expiresInSeconds`. ' +
      'Aucun autre champ n’est modifiable.',
  })
  @ApiParam({ name: 'organizationId', format: 'uuid' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Invitation mise à jour' })
  @ApiResponse({
    status: 409,
    description: 'Invitation déjà acceptée/révoquée/expirée',
  })
  async update(
    @CurrentContext() ctx: RequestContext,
    @Param('organizationId') organizationId: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpdateInvitationsSchema))
    body: UpdateInvitationsDto,
  ) {
    return this.svc.update(this.scope(ctx, organizationId), id, body);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // DELETE /v1/organizations/:organizationId/invitations/:id
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Révoque une invitation non consommée (soft-revoke).
   *
   * Idempotent : re-révoquer une invitation révoquée → 404 (même
   * traitement que « introuvable » — ne pas révéler l'état).
   */
  @Delete(':id')
  @RequirePermission('organization.update')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Révoquer une invitation',
    description:
      'Révoque l’invitation (`revoked_at = now()`). Idempotent : une ' +
      'invitation déjà acceptée/révoquée retourne 404.',
  })
  @ApiParam({ name: 'organizationId', format: 'uuid' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Invitation révoquée' })
  @ApiResponse({
    status: 404,
    description: 'Invitation introuvable ou déjà consommée',
  })
  async revoke(
    @CurrentContext() ctx: RequestContext,
    @Param('organizationId') organizationId: string,
    @Param('id') id: string,
  ) {
    return this.svc.revoke(this.scope(ctx, organizationId), id);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // INTERNES
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Réduit `ctx.organizationIds` à `[organizationId]` (URL) — scope RLS
   * strict à l'organisation ciblée par le path.
   *
   * `OrganizationGuard` a déjà validé que `organizationId` fait partie des
   * organisations accessibles à l'utilisateur (`ctx.organizationIds`). Le
   * scope ici ne réduit pas les droits — il les **restreint** à un seul
   * tenant pour cette requête.
   */
  private scope(ctx: RequestContext, organizationId: string): TenantContext {
    return {
      userId: ctx.userId,
      organizationIds: [organizationId],
    };
  }
}
