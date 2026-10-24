/**
 * Rôle : Contrôleur HTTP de `role_permissions` sous /v1/platform/role-permissions. OpenAPI (Swagger decorators), permissions, idempotence en création, pagination curseur. Traduit les erreurs du service en problem+json RFC 9457.
 *
 * Dépend de :
 *   - apps/api/src/features/access-control/role-permissions/role-permissions.service.ts
 *   - apps/api/src/common/guards/session.guard.ts
 *   - apps/api/src/common/guards/permissions.guard.ts
 *   - apps/api/src/common/guards/organization.guard.ts
 *   - apps/api/src/common/interceptors/idempotency.interceptor.ts
 *
 * Ressources DB touchées : role_permissions
 *
 * À implémenter :
 *   - @Get() list
 *   - @Get(':id') get
 *   - @Post() create
 *   - @Patch(':id') update
 *   - @Delete(':id') delete
 *
 * À respecter :
 *   - Permission lecture : members.read · écriture : platform.manage_users.
 *   - Documenter OpenAPI via @ApiOperation / @ApiResponse / @ApiTags.
 *   - Ne jamais renvoyer le message PostgreSQL brut au client.
 *   - @Post() exige Idempotency-Key (via IdempotencyInterceptor).
 *   - Pagination : ?limit=50&cursor=xxx, max 200.
 *   - Le organizationId est extrait du path via @Param, jamais du body.
 *
 * Migrations d'origine : 0003_organizations_access
 */
import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';

import { RolePermissionsService } from './role-permissions.service';
import { SessionGuard } from '../../../common/guards/session.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { OrganizationGuard } from '../../../common/guards/organization.guard';

/**
 * Contrôleur HTTP de `role_permissions`.
 * Permissions vérifiées côté serveur (jamais l'UI).
 */
@ApiTags('access-control/role-permissions')
@Controller('v1/access-control/role-permissions')
@UseGuards(SessionGuard, OrganizationGuard, PermissionsGuard)
export class RolePermissionsController {
  constructor(private readonly svc: RolePermissionsService) {}

  /** Liste paginée. */
  @Get()
  @ApiOperation({ summary: 'Liste' })
  async list(@Query('limit') limit?: string) {
    return this.svc.list({} as never, Number(limit) || 50);
  }

  /** Détail par ID. */
  @Get(':id')
  @ApiOperation({ summary: 'Détail' })
  async get(@Param('id') id: string) {
    return this.svc.findById({} as never, id);
  }
}
