import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { SessionGuard } from '../../../common/guards/session.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { MfaRecoveryCodesService } from './mfa-recovery-codes.service';
import type { TenantContext } from '../../../database/tenant-context';

/** Contrôleur mfa_recovery_codes — permissions vérifiées côté serveur. */
@Controller('v1/auth/mfa-recovery-codes')
@UseGuards(SessionGuard, PermissionsGuard)
export class MfaRecoveryCodesController {
  constructor(private readonly service: MfaRecoveryCodesService) {}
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
