/**
 * Contrôleur HTTP de consultation plateforme des souscriptions d’intégration.
 *
 * L’accès global est protégé par le rôle plateforme, la permission dédiée et
 * une politique RLS distincte. Les écritures de souscription ne sont pas
 * exposées par ce contrôleur.
 */
import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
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
import { PlatformRoleGuard } from '../../../common/guards/platform-role.guard';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import { INTEGRATIONS_PERMISSIONS } from '../integrations.permissions';
import {
  IntegrationSubscriptionResponse,
  ListIntegrationSubscriptionsResponse,
  ListPlatformSubscriptionsQueryDto,
  ListPlatformSubscriptionsQuerySchema,
  type ListPlatformSubscriptionsQuery,
} from './subscriptions.dto';
import { IntegrationSubscriptionsService } from './subscriptions.service';

/** Routes de lecture globale réservées aux administrateurs plateforme. */
@ApiTags('integrations/subscriptions')
@ApiCookieAuth('sessionCookie')
@Controller('integrations/subscriptions')
@UseGuards(PlatformRoleGuard)
@RequirePermission(INTEGRATIONS_PERMISSIONS.PLATFORM_MANAGE)
export class PlatformIntegrationSubscriptionsController {
  /**
   * @param service Service applicatif de lecture plateforme.
   */
  constructor(private readonly service: IntegrationSubscriptionsService) {}

  /**
   * Liste les souscriptions de toutes les organisations ou d’un tenant donné.
   *
   * @param ctx Contexte authentifié de l’administrateur plateforme.
   * @param query Filtres plateforme et paramètres de pagination validés.
   * @returns Page plateforme des souscriptions visibles.
   */
  @Get()
  @ApiOperation({
    summary: 'Lister les souscriptions d’intégration',
    description:
      'Retourne les souscriptions visibles par la plateforme; un filtre par organisation ' +
      'peut limiter la liste à un tenant précis.',
  })
  @ApiQuery({
    type: ListPlatformSubscriptionsQueryDto,
    description: 'Filtres plateforme facultatifs et pagination keyset.',
  })
  @ApiResponse({
    status: 200,
    description: 'Page plateforme des souscriptions.',
    type: ListIntegrationSubscriptionsResponse,
  })
  @ApiResponse({ status: 400, description: 'Filtre ou curseur invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description:
      'Rôle plateforme et permission platform.manage_integrations requis.',
  })
  list(
    @CurrentContext() ctx: RequestContext,
    @Query(new ZodValidationPipe(ListPlatformSubscriptionsQuerySchema))
    query: ListPlatformSubscriptionsQuery,
  ): Promise<ListIntegrationSubscriptionsResponse> {
    return this.service.listPlatform(ctx, query);
  }

  /**
   * Retourne le détail plateforme d’une souscription, quel que soit son tenant.
   *
   * @param ctx Contexte authentifié de l’administrateur plateforme.
   * @param id UUID de souscription extrait du chemin.
   * @returns Projection publique de la souscription.
   */
  @Get(':id')
  @ApiOperation({
    summary: 'Consulter une souscription d’intégration',
    description:
      'Retourne la souscription et son plan sans exposer de référence de facturation.',
  })
  @ApiParam({
    name: 'id',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID de la souscription.',
    example: 'be977535-5957-40ba-9f52-2b4d7f0a3ff3',
  })
  @ApiResponse({
    status: 200,
    description: 'Détail plateforme de la souscription.',
    type: IntegrationSubscriptionResponse,
  })
  @ApiResponse({ status: 400, description: 'Identifiant UUID invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({ status: 403, description: 'Permission plateforme requise.' })
  @ApiResponse({ status: 404, description: 'Souscription introuvable.' })
  findById(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<IntegrationSubscriptionResponse> {
    return this.service.findPlatformById(ctx, id);
  }
}
