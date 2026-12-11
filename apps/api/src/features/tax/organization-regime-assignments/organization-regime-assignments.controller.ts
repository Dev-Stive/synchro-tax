/**
 * Rôle : Contrôleur HTTP de `organization_regime_assignments` sous /v1/organizations/:organizationId/organization-regime-assignments. OpenAPI (Swagger decorators), permissions, idempotence en création, pagination curseur. Traduit les erreurs du service en problem+json RFC 9457.
 *
 * Dépend de :
 *   - apps/api/src/features/tax/organization-regime-assignments/organization-regime-assignments.service.ts
 *   - apps/api/src/common/guards/session.guard.ts
 *   - apps/api/src/common/guards/permissions.guard.ts
 *   - apps/api/src/common/guards/organization.guard.ts
 *   - apps/api/src/common/interceptors/idempotency.interceptor.ts
 *
 * Ressources DB touchées : organization_regime_assignments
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
  Body,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiTags, ApiOperation } from '@nestjs/swagger';
import {
  CurrentContext,
  type RequestContext,
} from '../../../common/decorators/current-context.decorator';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';

import { OrganizationRegimeAssignmentsService } from './organization-regime-assignments.service';
import { AssignRegimeUseCase } from '../use-cases/assign-regime.use-case';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import { z } from 'zod';

const AssignRegimeSchema = z
  .object({
    regimeId: z.string().uuid(),
    validFrom: z.string().date(),
    validThrough: z.string().date().nullable().optional(),
  })
  .strict();
import { SessionGuard } from '../../../common/guards/session.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { OrganizationGuard } from '../../../common/guards/organization.guard';

/**
 * Contrôleur HTTP de `organization_regime_assignments`.
 * Permissions vérifiées côté serveur (jamais l'UI).
 */
@ApiTags('tax/organization-regime-assignments')
@Controller('organizations/:organizationId/tax/organization-regime-assignments')
@UseGuards(SessionGuard, OrganizationGuard, PermissionsGuard)
export class OrganizationRegimeAssignmentsController {
  constructor(
    private readonly svc: OrganizationRegimeAssignmentsService,
    private readonly assignRegime: AssignRegimeUseCase,
  ) {}

  /** Liste paginée. */
  @Get()
  @RequirePermission('tax.read')
  @ApiOperation({ summary: 'Liste' })
  async list(
    @CurrentContext() ctx: RequestContext,
    @Query('limit') limit?: string,
  ) {
    return this.svc.list(ctx, Number(limit) || 50);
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

  @Post()
  @RequirePermission('tax.calculate')
  @ApiOperation({ summary: 'Assign a tax regime to the current organization' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['regimeId', 'validFrom'],
      properties: {
        regimeId: { type: 'string', format: 'uuid' },
        validFrom: { type: 'string', format: 'date' },
        validThrough: { type: 'string', format: 'date', nullable: true },
      },
    },
  })
  assign(
    @CurrentContext() ctx: RequestContext,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body(new ZodValidationPipe(AssignRegimeSchema))
    body: z.infer<typeof AssignRegimeSchema>,
  ) {
    return this.assignRegime.execute(ctx, {
      ...body,
      organizationId,
      validThrough: body.validThrough ?? null,
      source: 'declared_by_user',
    });
  }
}
