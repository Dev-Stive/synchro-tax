/**
 * Rôle : Contrôleur HTTP de `tax_obligation_types` sous /v1/platform/tax-obligation-types. OpenAPI (Swagger decorators), permissions, idempotence en création, pagination curseur. Traduit les erreurs du service en problem+json RFC 9457.
 *
 * Dépend de :
 *   - apps/api/src/features/tax/tax-obligation-types/tax-obligation-types.service.ts
 *   - apps/api/src/common/guards/session.guard.ts
 *   - apps/api/src/common/guards/permissions.guard.ts
 *   - apps/api/src/common/guards/organization.guard.ts
 *   - apps/api/src/common/interceptors/idempotency.interceptor.ts
 *
 * Ressources DB touchées : tax_obligation_types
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
 * Migrations d'origine : 0005_tax_reference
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
import { PlatformRoleGuard } from '../../../common/guards/platform-role.guard';

import { TaxObligationTypesService } from './tax-obligation-types.service';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';

/**
 * Contrôleur HTTP de `tax_obligation_types`.
 * Permissions vérifiées côté serveur (jamais l'UI).
 */
@ApiTags('tax/tax-obligation-types')
@Controller('platform/tax/tax-obligation-types')
@UseGuards(PlatformRoleGuard, PermissionsGuard)
export class TaxObligationTypesController {
  constructor(private readonly svc: TaxObligationTypesService) {}

  /** Liste paginée. */
  @Get()
  @RequirePermission('platform.validate_rules')
  @ApiOperation({ summary: 'Liste' })
  async list(
    @CurrentContext() ctx: RequestContext,
    @Query('limit') limit?: string,
  ) {
    return this.svc.list(ctx, Number(limit) || 50);
  }

  /** Détail par ID. */
  @Get(':id')
  @RequirePermission('platform.validate_rules')
  @ApiOperation({ summary: 'Détail' })
  async get(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.svc.findById(ctx, id);
  }
}
