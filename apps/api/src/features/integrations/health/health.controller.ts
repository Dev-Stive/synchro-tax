/**
 * Endpoints HTTP plateforme de consultation des disjoncteurs d’intégration.
 *
 * Cette ressource est une vue opérationnelle en lecture seule. Les endpoints
 * n’exposent aucune réponse brute de fournisseur et ne modifient pas les
 * disjoncteurs; les transitions restent gérées par l’exécution.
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
  IntegrationHealthResponse,
  ListIntegrationHealthQueryDto,
  ListIntegrationHealthQuerySchema,
  ListIntegrationHealthResponse,
  type ListIntegrationHealthQuery,
} from './health.dto';
import { IntegrationHealthService } from './health.service';

/** Contrôleur HTTP des lectures de santé réservées à la plateforme. */
@ApiTags('integrations/health')
@ApiCookieAuth('sessionCookie')
@Controller('integrations/health')
@UseGuards(PlatformRoleGuard)
export class IntegrationHealthController {
  /**
   * @param service Service applicatif des projections de santé.
   */
  constructor(private readonly service: IntegrationHealthService) {}

  /**
   * Liste les états persistés, avec filtres facultatifs sur leurs ressources parentes.
   *
   * @param ctx Contexte plateforme authentifié.
   * @param query Filtres validés par état, capacité, connexion, fournisseur et page.
   * @returns Page d’états du disjoncteur et curseur keyset de continuation.
   */
  @Get()
  @RequirePermission(INTEGRATIONS_PERMISSIONS.PLATFORM_MANAGE)
  @ApiOperation({
    summary: 'Lister les états de santé des intégrations',
    description:
      'Retourne les résultats de santé déjà persistés, avec filtres exacts et pagination keyset par UUID de capacité. ' +
      'Une capacité sans résultat persisté n’est pas synthétisée en état fermé.',
  })
  @ApiQuery({
    type: ListIntegrationHealthQueryDto,
    description: 'Filtres et paramètres de pagination.',
  })
  @ApiResponse({
    status: 200,
    description: 'Page des états du disjoncteur.',
    type: ListIntegrationHealthResponse,
  })
  @ApiResponse({ status: 400, description: 'Filtre ou curseur invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description:
      'Un rôle plateforme et la permission platform.manage_integrations sont requis.',
  })
  list(
    @CurrentContext() ctx: RequestContext,
    @Query(new ZodValidationPipe(ListIntegrationHealthQuerySchema))
    query: ListIntegrationHealthQuery,
  ): Promise<ListIntegrationHealthResponse> {
    return this.service.list(ctx, query);
  }

  /**
   * Charge un état de santé par l’UUID de sa capacité.
   *
   * @param ctx Contexte plateforme authentifié.
   * @param capabilityId UUID de capacité et clé primaire de l’état de santé.
   * @returns État du disjoncteur et liens de parenté sans secret.
   */
  @Get(':capabilityId')
  @RequirePermission(INTEGRATIONS_PERMISSIONS.PLATFORM_MANAGE)
  @ApiOperation({
    summary: 'Consulter l’état de santé d’une capacité',
    description:
      'Retourne le dernier état de disjoncteur persisté pour la capacité indiquée. ' +
      'Aucun état n’est créé à la lecture.',
  })
  @ApiParam({
    name: 'capabilityId',
    type: String,
    format: 'uuid',
    description: 'UUID de la capacité (clé primaire de l’état de santé).',
    example: '469e5527-99b3-4fea-88a0-368a83d00d80',
  })
  @ApiResponse({
    status: 200,
    description: 'État de santé de la capacité.',
    type: IntegrationHealthResponse,
  })
  @ApiResponse({ status: 400, description: 'UUID invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description:
      'Un rôle plateforme et la permission platform.manage_integrations sont requis.',
  })
  @ApiResponse({
    status: 404,
    description: 'Aucun état de santé persisté pour cette capacité.',
  })
  findByCapabilityId(
    @CurrentContext() ctx: RequestContext,
    @Param('capabilityId', ParseUUIDPipe) capabilityId: string,
  ): Promise<IntegrationHealthResponse> {
    return this.service.findByCapabilityId(ctx, capabilityId);
  }
}
