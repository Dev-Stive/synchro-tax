/**
 * Endpoints de consultation plateforme du journal des webhooks entrants.
 *
 * L’accès est réservé aux administrateurs de plateforme. Les endpoints
 * restent en lecture seule et n’exposent ni le payload brut ni les messages
 * internes de traitement.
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
  InboundEventIdSchema,
  ListConnectionInboundEventsQueryDto,
  ListConnectionInboundEventsQuerySchema,
  ListInboundEventsQueryDto,
  ListInboundEventsQuerySchema,
  ListInboundEventsResponse,
  InboundEventResponse,
  type ListConnectionInboundEventsQuery,
  type ListInboundEventsQuery,
} from './inbound-events.dto';
import { InboundEventsService } from './inbound-events.service';

/** Contrôleur HTTP en lecture seule des événements entrants. */
@ApiTags('integrations/inbound-events')
@ApiCookieAuth('sessionCookie')
@Controller('integrations')
@UseGuards(PlatformRoleGuard)
@RequirePermission(INTEGRATIONS_PERMISSIONS.PLATFORM_MANAGE)
export class InboundEventsController {
  /**
   * Injecte le service qui applique les règles de lecture des journaux webhook.
   *
   * @param service Service applicatif des événements entrants.
   */
  constructor(private readonly service: InboundEventsService) {}

  /**
   * Recherche les événements par connexion, type, signature ou état.
   *
   * @param ctx Contexte plateforme établi par l’authentification.
   * @param query Filtres normalisés et taille de page validés.
   * @returns Page expurgée du journal webhook.
   */
  @Get('inbound-events')
  @ApiOperation({
    summary: 'Lister les événements entrants',
    description:
      'Retourne une page bornée filtrable par connexion, type, état de ' +
      'signature, résultat de traitement et période. Le payload et le texte ' +
      'des erreurs restent masqués.',
  })
  @ApiQuery({
    type: ListInboundEventsQueryDto,
    description: 'Filtres exacts et curseur de pagination.',
  })
  @ApiResponse({
    status: 200,
    description: 'Page publique des événements entrants.',
    type: ListInboundEventsResponse,
  })
  @ApiResponse({ status: 400, description: 'Filtre ou curseur invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme et permission de gestion requis.',
  })
  list(
    @CurrentContext() ctx: RequestContext,
    @Query(new ZodValidationPipe(ListInboundEventsQuerySchema))
    query: ListInboundEventsQuery,
  ): Promise<ListInboundEventsResponse> {
    return this.service.list(ctx, query);
  }

  /**
   * Consulte un événement par son identifiant bigint décimal.
   *
   * @param ctx Contexte plateforme établi par l’authentification.
   * @param eventId Identifiant bigint conservé sous forme de chaîne.
   * @returns Projection minimisée de l’événement.
   */
  @Get('inbound-events/:eventId')
  @ApiOperation({
    summary: 'Consulter un événement entrant',
    description:
      'Retourne les métadonnées d’audit nécessaires à l’administration sans ' +
      'exposer le payload ni le texte libre d’erreur.',
  })
  @ApiParam({
    name: 'eventId',
    type: String,
    format: 'int64',
    description: 'Identifiant bigint décimal de l’événement.',
    example: '9274',
  })
  @ApiResponse({
    status: 200,
    description: 'Détail minimisé de l’événement.',
    type: InboundEventResponse,
  })
  @ApiResponse({ status: 400, description: 'Identifiant bigint invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({ status: 403, description: 'Permission plateforme requise.' })
  @ApiResponse({ status: 404, description: 'Événement introuvable.' })
  findById(
    @CurrentContext() ctx: RequestContext,
    @Param('eventId', new ZodValidationPipe(InboundEventIdSchema))
    eventId: string,
  ): Promise<InboundEventResponse> {
    return this.service.findById(ctx, eventId);
  }

  /**
   * Liste les événements d’une connexion en conservant le parent dans l’URL.
   *
   * @param ctx Contexte plateforme établi par l’authentification.
   * @param connectionId UUID parent validé par Nest.
   * @param query Filtres de page sans sélecteur client de connexion.
   * @returns Page des événements de cette connexion.
   */
  @Get('connections/:connectionId/inbound-events')
  @ApiOperation({
    summary: 'Lister les événements entrants d’une connexion',
    description:
      'Limite le journal à la connexion parent tout en conservant les filtres ' +
      'et la pagination bornée.',
  })
  @ApiParam({
    name: 'connectionId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID de la connexion parente.',
  })
  @ApiQuery({
    type: ListConnectionInboundEventsQueryDto,
    description: 'Filtres d’événement et curseur de pagination.',
  })
  @ApiResponse({
    status: 200,
    description: 'Page des événements de la connexion.',
    type: ListInboundEventsResponse,
  })
  @ApiResponse({ status: 400, description: 'Identifiant ou filtre invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({ status: 403, description: 'Permission plateforme requise.' })
  listForConnection(
    @CurrentContext() ctx: RequestContext,
    @Param('connectionId', ParseUUIDPipe) connectionId: string,
    @Query(new ZodValidationPipe(ListConnectionInboundEventsQuerySchema))
    query: ListConnectionInboundEventsQuery,
  ): Promise<ListInboundEventsResponse> {
    return this.service.listForConnection(ctx, connectionId, query);
  }

  /**
   * Consulte un événement sous son chemin de connexion parent.
   *
   * @param ctx Contexte plateforme établi par l’authentification.
   * @param connectionId UUID parent validé par Nest.
   * @param eventId Identifiant bigint décimal de l’événement.
   * @returns Projection uniquement si le parent concorde.
   */
  @Get('connections/:connectionId/inbound-events/:eventId')
  @ApiOperation({
    summary: 'Consulter un événement entrant d’une connexion',
    description:
      'Vérifie que l’événement appartient à la connexion indiquée dans le ' +
      'chemin avant de retourner sa projection minimisée.',
  })
  @ApiParam({
    name: 'connectionId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID de la connexion parente.',
  })
  @ApiParam({
    name: 'eventId',
    type: String,
    format: 'int64',
    description: 'Identifiant bigint décimal de l’événement.',
    example: '9274',
  })
  @ApiResponse({
    status: 200,
    description: 'Détail minimisé de l’événement.',
    type: InboundEventResponse,
  })
  @ApiResponse({ status: 400, description: 'Identifiant invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({ status: 403, description: 'Permission plateforme requise.' })
  @ApiResponse({
    status: 404,
    description: 'Événement introuvable sous cette connexion.',
  })
  findForConnection(
    @CurrentContext() ctx: RequestContext,
    @Param('connectionId', ParseUUIDPipe) connectionId: string,
    @Param('eventId', new ZodValidationPipe(InboundEventIdSchema))
    eventId: string,
  ): Promise<InboundEventResponse> {
    return this.service.findForConnection(ctx, connectionId, eventId);
  }
}
