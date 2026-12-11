/**
 * Rôle : Contrôleur HTTP de `financial_accounts` sous /v1/organizations/:organizationId/financial-accounts. OpenAPI (Swagger decorators), permissions, idempotence en création, pagination curseur. Traduit les erreurs du service en problem+json RFC 9457.
 *
 * Dépend de :
 *   - apps/api/src/features/treasury/financial-accounts/financial-accounts.service.ts
 *   - apps/api/src/common/guards/session.guard.ts
 *   - apps/api/src/common/guards/permissions.guard.ts
 *   - apps/api/src/common/guards/organization.guard.ts
 *   - apps/api/src/common/interceptors/idempotency.interceptor.ts
 *
 * Ressources DB touchées : financial_accounts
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
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam } from '@nestjs/swagger';

import { FinancialAccountsService } from './financial-accounts.service';
import { CurrentContext } from '../../../common/decorators/current-context.decorator';
import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { SessionGuard } from '../../../common/guards/session.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { OrganizationGuard } from '../../../common/guards/organization.guard';
import { ACCOUNTING_PERMISSIONS } from '../../accounting/accounting.permissions';

/**
 * Contrôleur HTTP de `financial_accounts`.
 * Permissions vérifiées côté serveur (jamais l'UI).
 */
@ApiTags('treasury/financial-accounts')
@Controller('organizations/:organizationId/treasury/financial-accounts')
@UseGuards(SessionGuard, OrganizationGuard, PermissionsGuard)
export class FinancialAccountsController {
  constructor(private readonly svc: FinancialAccountsService) {}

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
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.svc.findById(ctx, organizationId, id);
  }
}
