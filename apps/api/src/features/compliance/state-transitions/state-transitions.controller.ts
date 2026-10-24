import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { SessionGuard } from '../../../common/guards/session.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { StateTransitionsService } from './state-transitions.service';
import type { TenantContext } from '../../../database/tenant-context';

/** Contrôleur state_transitions — permissions vérifiées côté serveur. */
@Controller('v1/compliance/state-transitions')
@UseGuards(SessionGuard, PermissionsGuard)
export class StateTransitionsController {
  constructor(private readonly service: StateTransitionsService) {}
  @Get() list(@Query('limit') limit?: string) {
    return this.service.list(
      {} as unknown as TenantContext,
      Number(limit) || 50,
    );
  }
  @Get(':id') get(@Param('id') id: string) {
    return this.service.findById({} as unknown as TenantContext, id);
  }
}
