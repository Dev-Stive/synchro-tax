import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import {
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
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import { ACCOUNTING_PERMISSIONS } from '../accounting.permissions';
import {
  DashboardSummaryQuerySchema,
  type DashboardSummaryQuery,
  type DashboardSummaryResponse,
  DashboardSummaryUseCase,
} from '../use-cases/dashboard-summary.use-case';
import { DashboardSummaryResponseDto } from './accounting-entries.dto';

@ApiTags('accounting/entries')
@ApiCookieAuth('sessionCookie')
@Controller('organizations/:organizationId/accounting/entries')
export class OrganizationAccountingDashboardController {
  constructor(private readonly dashboardSummary: DashboardSummaryUseCase) {}

  @Get('dashboard')
  @RequirePermission(ACCOUNTING_PERMISSIONS.ACCOUNTING_READ)
  @ApiOperation({
    summary: 'Tableau de bord comptable de l’organisation',
    description:
      'Agrège le cashflow mensuel et la balance pour l’organisation du chemin.',
  })
  @ApiParam({ name: 'organizationId', format: 'uuid' })
  @ApiQuery({
    name: 'periodFrom',
    type: String,
    required: true,
    format: 'date',
  })
  @ApiQuery({ name: 'periodTo', type: String, required: true, format: 'date' })
  @ApiQuery({ name: 'categoryIds', type: [String], required: false })
  @ApiResponse({ status: 200, type: DashboardSummaryResponseDto })
  @ApiResponse({ status: 401, description: 'Session absente ou expiree' })
  @ApiResponse({
    status: 403,
    description: 'Permission accounting.read absente',
  })
  @ApiResponse({ status: 404, description: 'Organisation inaccessible' })
  async dashboard(
    @CurrentContext() ctx: RequestContext,
    @Param('organizationId', ParseUUIDPipe) _organizationId: string,
    @Query(new ZodValidationPipe(DashboardSummaryQuerySchema))
    query: DashboardSummaryQuery,
  ): Promise<DashboardSummaryResponse> {
    // OrganizationGuard validates membership and sets ctx.organizationId
    // from this route parameter before the permission guard runs.
    return this.dashboardSummary.execute(ctx, query);
  }
}
