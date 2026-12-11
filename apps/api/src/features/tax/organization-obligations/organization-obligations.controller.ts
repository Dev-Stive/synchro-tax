/**
 * Rôle : Contrôleur HTTP de `organization_obligations` sous /v1/organizations/:organizationId/organization-obligations. OpenAPI (Swagger decorators), permissions, idempotence en création, pagination curseur. Traduit les erreurs du service en problem+json RFC 9457.
 *
 * Dépend de :
 *   - apps/api/src/features/tax/organization-obligations/organization-obligations.service.ts
 *   - apps/api/src/common/guards/session.guard.ts
 *   - apps/api/src/common/guards/permissions.guard.ts
 *   - apps/api/src/common/guards/organization.guard.ts
 *   - apps/api/src/common/interceptors/idempotency.interceptor.ts
 *
 * Ressources DB touchées : organization_obligations
 *
 * À implémenter :
 *   - @Get() list
 *   - @Get(':id') get
 *   - @Post() create
 *   - @Patch(':id') update
 *
 * À respecter :
 *   - Permission lecture : tax.read · écriture : tax.calculate.
 *   - Documenter OpenAPI via @ApiOperation / @ApiResponse / @ApiTags.
 *   - Ne jamais renvoyer le message PostgreSQL brut au client.
 *   - @Post() exige Idempotency-Key (via IdempotencyInterceptor).
 *   - Pagination : ?limit=50&cursor=xxx, max 200.
 *   - Le organizationId est extrait du path via @Param,
ParseUUIDPipe, jamais du body.
 *
 * Migrations d'origine : 0007_tax_declarations
 */
import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import {
  CurrentContext,
  type RequestContext,
} from '../../../common/decorators/current-context.decorator';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';

import { OrganizationObligationsService } from './organization-obligations.service';
import { ListObligationsUseCase } from '../use-cases/list-obligations.use-case';
import { SessionGuard } from '../../../common/guards/session.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { OrganizationGuard } from '../../../common/guards/organization.guard';

/**
 * Contrôleur HTTP de `organization_obligations`.
 * Permissions vérifiées côté serveur (jamais l'UI).
 */
@ApiTags('tax/organization-obligations')
@Controller('organizations/:organizationId/tax/organization-obligations')
@UseGuards(SessionGuard, OrganizationGuard, PermissionsGuard)
export class OrganizationObligationsController {
  constructor(
    private readonly svc: OrganizationObligationsService,
    private readonly listObligations: ListObligationsUseCase,
  ) {}

  /** Liste paginée. */
  @Get()
  @RequirePermission('tax.read')
  @ApiOperation({ summary: 'Liste' })
  async list(
    @CurrentContext() ctx: RequestContext,
    @Query('limit') limit?: string,
  ) {
    return this.listObligations.execute(ctx, { limit: Number(limit) || 50 });
  }

  /** Détail par ID. */
  @Get(':id')
  @RequirePermission('tax.read')
  @ApiOperation({ summary: 'Détail' })
  async get(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.svc.findById(ctx, id);
  }
}
