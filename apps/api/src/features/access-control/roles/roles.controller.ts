/**
 * Rôle : Contrôleur HTTP du catalogue de rôles — sous
 * `/v1/access/roles/*`. Le préfixe `v1` est posé par `main.ts`.
 *
 * ⚠️ **Table globale** (mais avec `organization_id` nullable pour les
 *    rôles custom) :
 *    - **Lecture** (`GET`) : `SessionGuard`-only — tout utilisateur
 *      authentifié peut lire le catalogue (rôles système universels +
 *      rôles custom de ses orgs, RLS).
 *    - **Écriture** (`POST`/`PATCH`/`DELETE`/`PUT`) :
 *      `PlatformRoleGuard` (local `@UseGuards`) — admin plateforme
 *      uniquement.
 *
 * ⚠️ **`PermissionsGuard` est no-op** — pas de `:organizationId` dans
 *    le path → `ctx.membershipId = null`. Le `@RequirePermission` est
 *    documentaire uniquement. L'enforcement réel = `PlatformRoleGuard`.
 *
 * ⚠️ **Rôles système immuables** — `update`/`delete`/`setPermissions`
 *    sur un `is_system = TRUE` → **409** (vérifié par le service).
 *
 * ⚠️ **Ordre CRITIQUE des routes** :
 *    - `GET /system` et `GET /org/:organizationId` (statiques)
 *      DOIVENT être déclarés AVANT `GET /:id` (dynamique).
 *    - Sinon NestJS matcherait `system` comme un `:id` → 404 silencieux.
 *
 * ⚠️ **Création de rôles custom par un admin d'organisation** —
 *    **NON exposée ici**. Cette route `/v1/access/roles` est protégée
 *    par `PlatformRoleGuard` (admin plateforme). Pour qu'un admin
 *    d'org puisse créer un rôle custom de son org, il faudrait une
 *    route séparée `/v1/organizations/:organizationId/roles` avec
 *    `PermissionsGuard + @RequirePermission('members.manage')` — hors
 *    périmètre Vague 5.
 *
 * Dépend de :
 *   - `./roles.service.ts`
 *   - `./roles.dto.ts`
 *   - `../../../common/decorators/current-context.decorator.ts`
 *   - `../../../common/decorators/require-permission.decorator.ts`
 *   - `../../../common/guards/platform-role.guard.ts`
 *   - `../../../common/pipes/zod-validation.pipe.ts`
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

import {
  CurrentContext,
  type RequestContext,
} from '../../../common/decorators/current-context.decorator';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PlatformRoleGuard } from '../../../common/guards/platform-role.guard';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import {
  CreateRoleRequest,
  CreateRoleSchema,
  ListRolesQueryDto,
  ListRolesQuerySchema,
  ListRolesResponseDto,
  RoleResponse,
  SetRolePermissionsRequest,
  SetRolePermissionsResponse,
  SetRolePermissionsSchema,
  UpdateRoleRequest,
  UpdateRoleSchema,
  type CreateRoleDto,
  type ListRolesQuery,
  type SetRolePermissionsDto,
  type UpdateRoleDto,
} from './roles.dto';
import { RolesService } from './roles.service';

/**
 * Contrôleur HTTP du catalogue de rôles.
 *
 * Routes :
 *   - GET    /v1/access/roles                          — liste paginée
 *   - GET    /v1/access/roles/system                   — rôles système
 *   - GET    /v1/access/roles/org/:organizationId      — rôles custom d'une org
 *   - GET    /v1/access/roles/:id                      — détail
 *   - POST   /v1/access/roles                          — création (PlatformRoleGuard)
 *   - PATCH  /v1/access/roles/:id                      — mise à jour (PlatformRoleGuard)
 *   - DELETE /v1/access/roles/:id                      — suppression (PlatformRoleGuard, 204)
 *   - PUT    /v1/access/roles/:id/permissions          — remplace les permissions (PlatformRoleGuard)
 */
@ApiTags('access/roles')
@ApiCookieAuth('sessionCookie')
@Controller('access/roles')
export class RolesController {
  constructor(private readonly svc: RolesService) {}

  // ══════════════════════════════════════════════════════════════════════════
  // GET / — liste paginée
  // ══════════════════════════════════════════════════════════════════════════

  @Get()
  @ApiOperation({
    summary: 'Liste paginée des rôles',
    description:
      'Retourne les rôles (système + custom) avec filtres (`scopeKind`, ' +
      '`organizationId`, `isSystem`, `q`) et pagination keyset. Tri : ' +
      '`createdAt DESC, id DESC`.',
  })
  @ApiQuery({ type: ListRolesQueryDto })
  @ApiResponse({ status: 200, type: ListRolesResponseDto })
  @ApiResponse({ status: 400, description: 'Query invalide' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  async list(
    @CurrentContext() ctx: RequestContext,
    @Query(new ZodValidationPipe(ListRolesQuerySchema))
    query: ListRolesQuery,
  ): Promise<ListRolesResponseDto> {
    return this.svc.list(ctx, query);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // GET /system — rôles système (AVANT :id)
  // ══════════════════════════════════════════════════════════════════════════

  @Get('system')
  @ApiOperation({
    summary: 'Rôles système (modèles GUC)',
    description:
      'Retourne les 9 rôles système seedés (org_owner, org_admin, ' +
      'accountant, preparer, approver, viewer, platform_admin, ' +
      'rules_validator, support_agent) triés par `code ASC`. Pas de ' +
      'pagination.',
  })
  @ApiResponse({ status: 200, type: [RoleResponse] })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  async listSystem(
    @CurrentContext() ctx: RequestContext,
  ): Promise<RoleResponse[]> {
    return this.svc.listSystem(ctx);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // GET /org/:organizationId — rôles custom d'une org (AVANT :id)
  // ══════════════════════════════════════════════════════════════════════════

  @Get('org/:organizationId')
  @ApiOperation({
    summary: 'Rôles custom d’une organisation',
    description:
      'Retourne les rôles custom (`is_system = FALSE`) créés par une ' +
      'organisation donnée, triés par `code ASC`. Pas de pagination ' +
      '(< 20 rôles par org typique).',
  })
  @ApiParam({
    name: 'organizationId',
    format: 'uuid',
    description: 'UUID de l’organisation',
  })
  @ApiResponse({ status: 200, type: [RoleResponse] })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({
    status: 403,
    description: 'Organisation hors du périmètre RLS',
  })
  async listCustom(
    @CurrentContext() ctx: RequestContext,
    @Param('organizationId') organizationId: string,
  ): Promise<RoleResponse[]> {
    return this.svc.listCustom(ctx, organizationId);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // GET /:id — détail (DYNAMIQUE — DERNIER)
  // ══════════════════════════════════════════════════════════════════════════

  @Get(':id')
  @ApiOperation({
    summary: 'Détail d’un rôle',
    description: 'Retourne le rôle identifié par son UUID (système ou custom).',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, type: RoleResponse })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({ status: 404, description: 'Rôle introuvable' })
  async findById(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<RoleResponse> {
    return this.svc.findById(ctx, id);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // POST / — création (PlatformRoleGuard)
  // ══════════════════════════════════════════════════════════════════════════

  @Post()
  @UseGuards(PlatformRoleGuard)
  @RequirePermission('platform.manage_users')
  @ApiOperation({
    summary: 'Créer un rôle (admin plateforme)',
    description:
      'Crée un rôle système (`isSystem=true`) ou un rôle custom pour ' +
      'n’importe quelle organisation. La convention `platform.*` → ' +
      '`scopeKind=platform` est vérifiée par Zod. Requiert un rôle ' +
      'plateforme actif (`PlatformRoleGuard`).',
  })
  @ApiBody({ type: CreateRoleRequest })
  @ApiResponse({ status: 201, type: RoleResponse })
  @ApiResponse({ status: 400, description: 'Body invalide' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme actif requis',
  })
  @ApiResponse({
    status: 409,
    description: 'Code déjà existant pour ce scope',
  })
  async create(
    @CurrentContext() ctx: RequestContext,
    @Body(new ZodValidationPipe(CreateRoleSchema))
    body: CreateRoleDto,
  ): Promise<RoleResponse> {
    return this.svc.create(ctx, body);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // PATCH /:id — mise à jour (PlatformRoleGuard)
  // ══════════════════════════════════════════════════════════════════════════

  @Patch(':id')
  @UseGuards(PlatformRoleGuard)
  @RequirePermission('platform.manage_users')
  @ApiOperation({
    summary: 'Mettre à jour le libellé d’un rôle custom (admin plateforme)',
    description:
      'Met à jour le libellé d’un rôle. Les rôles système ' +
      '(`isSystem=true`) sont immuables → 409. Requiert un rôle ' +
      'plateforme actif.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: UpdateRoleRequest })
  @ApiResponse({ status: 200, type: RoleResponse })
  @ApiResponse({ status: 400, description: 'Body invalide' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme actif requis',
  })
  @ApiResponse({ status: 404, description: 'Rôle introuvable' })
  @ApiResponse({
    status: 409,
    description: 'Rôle système immuable',
  })
  async update(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateRoleSchema))
    body: UpdateRoleDto,
  ): Promise<RoleResponse> {
    return this.svc.update(ctx, id, body);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // DELETE /:id — suppression (PlatformRoleGuard, 204)
  // ══════════════════════════════════════════════════════════════════════════

  @Delete(':id')
  @UseGuards(PlatformRoleGuard)
  @RequirePermission('platform.manage_users')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Supprimer un rôle custom (admin plateforme)',
    description:
      'Supprime définitivement un rôle custom. Les rôles système sont ' +
      'immuables → 409. Échoue (409) si le rôle est référencé par un ' +
      'member, une invitation ou une assignation plateforme. Requiert ' +
      'un rôle plateforme actif.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 204, description: 'Rôle supprimé' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme actif requis',
  })
  @ApiResponse({ status: 404, description: 'Rôle introuvable' })
  @ApiResponse({
    status: 409,
    description: 'Rôle système immuable OU rôle référencé',
  })
  async delete(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.svc.delete(ctx, id);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // PUT /:id/permissions — remplace les permissions (PlatformRoleGuard)
  // ══════════════════════════════════════════════════════════════════════════

  @Put(':id/permissions')
  @UseGuards(PlatformRoleGuard)
  @RequirePermission('platform.manage_users')
  @ApiOperation({
    summary: 'Remplacer les permissions d’un rôle custom (admin plateforme)',
    description:
      'Remplace ATOMIQUEMENT la liste complète des permissions du rôle ' +
      '(DELETE + INSERT transactionnel). Les rôles système sont immuables ' +
      '→ 409. Tableau vide = dépouiller le rôle. Requiert un rôle ' +
      'plateforme actif.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: SetRolePermissionsRequest })
  @ApiResponse({ status: 200, type: SetRolePermissionsResponse })
  @ApiResponse({
    status: 400,
    description: 'Body invalide OU code de permission inexistant',
  })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme actif requis',
  })
  @ApiResponse({ status: 404, description: 'Rôle introuvable' })
  @ApiResponse({
    status: 409,
    description: 'Rôle système immuable',
  })
  async setPermissions(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(SetRolePermissionsSchema))
    body: SetRolePermissionsDto,
  ): Promise<SetRolePermissionsResponse> {
    return this.svc.setPermissions(ctx, id, body);
  }
}
