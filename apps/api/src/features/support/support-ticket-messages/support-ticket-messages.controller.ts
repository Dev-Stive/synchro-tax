/**
 * Rôle : Contrôleur HTTP de `support_ticket_messages` sous /v1/platform/support-ticket-messages. OpenAPI (Swagger decorators), permissions, idempotence en création, pagination curseur. Traduit les erreurs du service en problem+json RFC 9457.
 *
 * Dépend de :
 *   - apps/api/src/features/support/support-ticket-messages/support-ticket-messages.service.ts
 *   - apps/api/src/common/guards/session.guard.ts
 *   - apps/api/src/common/guards/permissions.guard.ts
 *   - apps/api/src/common/guards/organization.guard.ts
 *   - apps/api/src/common/interceptors/idempotency.interceptor.ts
 *
 * Ressources DB touchées : support_ticket_messages
 *
 * À implémenter :
 *   - @Get() list
 *   - @Get(':id') get
 *   - @Post() create
 *   - @Patch(':id') update
 *   - @Delete(':id') delete
 *
 * À respecter :
 *   - Permission lecture : platform.handle_support · écriture : platform.handle_support.
 *   - Documenter OpenAPI via @ApiOperation / @ApiResponse / @ApiTags.
 *   - Ne jamais renvoyer le message PostgreSQL brut au client.
 *   - @Post() exige Idempotency-Key (via IdempotencyInterceptor).
 *   - Pagination : ?limit=50&cursor=xxx, max 200.
 *   - Le organizationId est extrait du path via @Param,
ParseUUIDPipe, jamais du body.
 *
 * Migrations d'origine : 0009_platform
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

import { SupportTicketMessagesService } from './support-ticket-messages.service';
import { SessionGuard } from '../../../common/guards/session.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { OrganizationGuard } from '../../../common/guards/organization.guard';

/**
 * Contrôleur HTTP de `support_ticket_messages`.
 * Permissions vérifiées côté serveur (jamais l'UI).
 */
@ApiTags('support/support-ticket-messages')
@Controller('support/support-ticket-messages')
@UseGuards(SessionGuard, OrganizationGuard, PermissionsGuard)
export class SupportTicketMessagesController {
  constructor(private readonly svc: SupportTicketMessagesService) {}

  /** Liste paginée. */
  @Get()
  @ApiOperation({ summary: 'Liste' })
  async list(@Query('limit') limit?: string) {
    return this.svc.list({} as never, Number(limit) || 50);
  }

  /** Détail par ID. */
  @Get(':id')
  @ApiOperation({ summary: 'Détail' })
  async get(@Param('id', ParseUUIDPipe) id: string) {
    return this.svc.findById({} as never, id);
  }
}
