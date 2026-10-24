/**
 * Rôle : Contrôleur HTTP de `organization_identifiers` sous /v1/organizations/:organizationId/organization-identifiers. OpenAPI (Swagger decorators), permissions, idempotence en création, pagination curseur. Traduit les erreurs du service en problem+json RFC 9457.
 *
 * Dépend de :
 *   - apps/api/src/features/organizations/organization-identifiers/organization-identifiers.service.ts
 *   - apps/api/src/common/guards/session.guard.ts
 *   - apps/api/src/common/guards/permissions.guard.ts
 *   - apps/api/src/common/guards/organization.guard.ts
 *   - apps/api/src/common/interceptors/idempotency.interceptor.ts
 *
 * Ressources DB touchées : organization_identifiers
 *
 * À implémenter :
 *   - @Get() list
 *   - @Get(':id') get
 *   - @Post() create
 *   - @Patch(':id') update
 *   - @Delete(':id') delete
 *
 * À respecter :
 *   - Permission lecture : organization.read · écriture : organization.update.
 *   - Documenter OpenAPI via @ApiOperation / @ApiResponse / @ApiTags.
 *   - Ne jamais renvoyer le message PostgreSQL brut au client.
 *   - @Post() exige Idempotency-Key (via IdempotencyInterceptor).
 *   - Pagination : ?limit=50&cursor=xxx, max 200.
 *   - Le organizationId est extrait du path via @Param, jamais du body.
 *
 * Migrations d'origine : 0013_cemac_multicountry
 */
import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';

import { OrganizationIdentifiersService } from './organization-identifiers.service';
import { SessionGuard } from '../../../common/guards/session.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { OrganizationGuard } from '../../../common/guards/organization.guard';

/**
 * Contrôleur HTTP de `organization_identifiers`.
 * Permissions vérifiées côté serveur (jamais l'UI).
 */
@ApiTags('organizations/organization-identifiers')
@Controller('v1/organizations/organization-identifiers')
@UseGuards(SessionGuard, OrganizationGuard, PermissionsGuard)
export class OrganizationIdentifiersController {
  constructor(private readonly svc: OrganizationIdentifiersService) {}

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
