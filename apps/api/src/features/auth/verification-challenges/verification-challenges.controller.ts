import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { SessionGuard } from '../../../common/guards/session.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { VerificationChallengesService } from './verification-challenges.service';
import type { TenantContext } from '../../../database/tenant-context';

/** Contrôleur verification_challenges — permissions vérifiées côté serveur. */
@Controller('v1/auth/verification-challenges')
@UseGuards(SessionGuard, PermissionsGuard)
export class VerificationChallengesController {
  constructor(private readonly service: VerificationChallengesService) {}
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
