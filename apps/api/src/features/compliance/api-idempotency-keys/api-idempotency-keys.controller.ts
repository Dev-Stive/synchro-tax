import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { SessionGuard } from '../../../common/guards/session.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { ApiIdempotencyKeysService } from './api-idempotency-keys.service';
import type { TenantContext } from '../../../database/tenant-context';

/** Contrôleur api_idempotency_keys — permissions vérifiées côté serveur. */
@Controller('v1/compliance/api-idempotency-keys')
@UseGuards(SessionGuard, PermissionsGuard)
export class ApiIdempotencyKeysController {
  constructor(private readonly service: ApiIdempotencyKeysService) {}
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
