import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { SessionGuard } from '../../../common/guards/session.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { OutboxEventsService } from './outbox-events.service';
import type { TenantContext } from '../../../database/tenant-context';

/** Contrôleur outbox_events — permissions vérifiées côté serveur. */
@Controller('v1/compliance/outbox-events')
@UseGuards(SessionGuard, PermissionsGuard)
export class OutboxEventsController {
  constructor(private readonly service: OutboxEventsService) {}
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
