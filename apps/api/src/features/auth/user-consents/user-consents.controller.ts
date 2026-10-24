/**
 * Rôle : Contrôleur HTTP de `user_consents` sous /v1/me/user-consents. OpenAPI (Swagger decorators), permissions, idempotence en création, pagination curseur. Traduit les erreurs du service en problem+json RFC 9457.
 *
 * Dépend de :
 *   - apps/api/src/features/auth/user-consents/user-consents.service.ts
 *   - apps/api/src/common/guards/session.guard.ts
 *   - apps/api/src/common/guards/permissions.guard.ts
 *   - apps/api/src/common/guards/organization.guard.ts
 *   - apps/api/src/common/interceptors/idempotency.interceptor.ts
 *
 * Ressources DB touchées : user_consents
 *
 * À implémenter :
 *   - @Get() list
 *   - @Get(':id') get
 *   - @Post() create
 *   - @Patch(':id') update
 *
 * À respecter :
 *   - Permission lecture : self · écriture : self.
 *   - Documenter OpenAPI via @ApiOperation / @ApiResponse / @ApiTags.
 *   - Ne jamais renvoyer le message PostgreSQL brut au client.
 *   - @Post() exige Idempotency-Key (via IdempotencyInterceptor).
 *   - Pagination : ?limit=50&cursor=xxx, max 200.
 *   - Le organizationId est extrait du path via @Param, jamais du body.
 *
 * Migrations d'origine : 0002_identity
 */
import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';

import { UserConsentsService } from './user-consents.service';
import { SessionGuard } from '../../../common/guards/session.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { OrganizationGuard } from '../../../common/guards/organization.guard';

/**
 * Contrôleur HTTP de `user_consents`.
 * Permissions vérifiées côté serveur (jamais l'UI).
 */
@ApiTags('auth/user-consents')
@Controller('v1/auth/user-consents')
@UseGuards(SessionGuard, OrganizationGuard, PermissionsGuard)
export class UserConsentsController {
  constructor(private readonly svc: UserConsentsService) {}

  /** Liste paginée. */
  @Get()
  @ApiOperation({ summary: 'Liste' })
  async list(@Query('limit') limit?: string) {
    return this.svc.list({} as never, Number(limit) || 50);
  }

  /** Détail par ID. */
  @Get(':id')
  @ApiOperation({ summary: 'Détail' })
  async get(@Param('id') id: string) {
    return this.svc.findById({} as never, id);
  }
}
