/**
 * Rôle : Contrôleur HTTP de `import_rows` sous /v1/organizations/:organizationId/import-rows. OpenAPI (Swagger decorators), permissions, idempotence en création, pagination curseur. Traduit les erreurs du service en problem+json RFC 9457.
 *
 * Dépend de :
 *   - apps/api/src/features/treasury/import-rows/import-rows.service.ts
 *   - apps/api/src/common/guards/session.guard.ts
 *   - apps/api/src/common/guards/permissions.guard.ts
 *   - apps/api/src/common/guards/organization.guard.ts
 *   - apps/api/src/common/interceptors/idempotency.interceptor.ts
 *
 * Ressources DB touchées : import_rows
 *
 * À implémenter :
 *   - @Get() list
 *   - @Get(':id') get
 *   - @Post() create
 *   - @Patch(':id') update
 *   - @Delete(':id') delete
 *
 * À respecter :
 *   - Permission lecture : accounting.read · écriture : accounting.write.
 *   - Documenter OpenAPI via @ApiOperation / @ApiResponse / @ApiTags.
 *   - Ne jamais renvoyer le message PostgreSQL brut au client.
 *   - @Post() exige Idempotency-Key (via IdempotencyInterceptor).
 *   - Pagination : ?limit=50&cursor=xxx, max 200.
 *   - Le organizationId est extrait du path via @Param,
ParseUUIDPipe, jamais du body.
 *
 * Migrations d'origine : 0017_treasury_ledger
 */
import {
  Controller,
  BadRequestException,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam } from '@nestjs/swagger';

import { ImportRowsService } from './import-rows.service';
import { CurrentContext } from '../../../common/decorators/current-context.decorator';
import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { SessionGuard } from '../../../common/guards/session.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { OrganizationGuard } from '../../../common/guards/organization.guard';
import { ACCOUNTING_PERMISSIONS } from '../../accounting/accounting.permissions';

/**
 * Contrôleur HTTP de `import_rows`.
 * Permissions vérifiées côté serveur (jamais l'UI).
 */
@ApiTags('treasury/import-rows')
@Controller('organizations/:organizationId/treasury/import-rows')
@UseGuards(SessionGuard, OrganizationGuard, PermissionsGuard)
export class ImportRowsController {
  constructor(private readonly svc: ImportRowsService) {}

  /** Liste paginée. */
  @Get()
  @RequirePermission(ACCOUNTING_PERMISSIONS.ACCOUNTING_READ)
  @ApiParam({ name: 'organizationId', format: 'uuid' })
  @ApiOperation({ summary: 'Liste' })
  async list(
    @CurrentContext() ctx: RequestContext,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Query('limit') limit?: string,
  ) {
    return this.svc.list(ctx, organizationId, Number(limit) || 50);
  }

  /** Détail par ID. */
  @Get(':id')
  @RequirePermission(ACCOUNTING_PERMISSIONS.ACCOUNTING_READ)
  @ApiParam({ name: 'organizationId', format: 'uuid' })
  @ApiOperation({ summary: 'Détail' })
  async get(
    @CurrentContext() ctx: RequestContext,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('id') id: string,
  ) {
    if (!/^[1-9]\d*$/.test(id)) throw new BadRequestException();
    return this.svc.findById(ctx, organizationId, id);
  }
}
