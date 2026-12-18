/**
 * Endpoints de consultation plateforme du journal append-only des échanges.
 *
 * Les requêtes générales et imbriquées sont protégées par le rôle plateforme
 * et la permission existante. Aucun identifiant d’organisation ni aucune
 * métadonnée brute de requête/réponse ne peut être demandé par le client.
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
  ExchangeIdSchema,
  ListConnectionExchangesQueryDto,
  ListConnectionExchangesQuerySchema,
  ListExchangesQueryDto,
  ListExchangesQuerySchema,
  ListExchangesResponse,
  ExchangeResponse,
  type ListConnectionExchangesQuery,
  type ListExchangesQuery,
} from './exchanges.dto';
import { ExchangesService } from './exchanges.service';

/** Contrôleur HTTP en lecture seule du journal des échanges. */
@ApiTags('integrations/exchanges')
@ApiCookieAuth('sessionCookie')
@Controller('integrations')
@UseGuards(PlatformRoleGuard)
@RequirePermission(INTEGRATIONS_PERMISSIONS.PLATFORM_MANAGE)
export class ExchangesController {
  /**
   * Injecte le service qui applique les règles de consultation du journal.
   *
   * @param service Service applicatif des échanges.
   */
  constructor(private readonly service: ExchangesService) {}

  /**
   * Recherche les échanges avec filtres exacts et pagination keyset.
   *
   * @param ctx Contexte plateforme établi par l’authentification.
   * @param query Filtres normalisés et taille de page validés.
   * @returns Page expurgée du journal.
   */
  @Get('exchanges')
  @ApiOperation({
    summary: 'Lister les échanges d’intégration',
    description:
      'Retourne une page bornée des échanges, filtrable par connexion, ' +
      'direction, capacité, corrélation, statut et période. Les métadonnées ' +
      'brutes et les raisons de repli ne sont pas exposées.',
  })
  @ApiQuery({
    type: ListExchangesQueryDto,
    description: 'Filtres exacts et curseur de pagination.',
  })
  @ApiResponse({
    status: 200,
    description: 'Page publique des échanges.',
    type: ListExchangesResponse,
  })
  @ApiResponse({ status: 400, description: 'Filtre ou curseur invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme et permission de gestion requis.',
  })
  list(
    @CurrentContext() ctx: RequestContext,
    @Query(new ZodValidationPipe(ListExchangesQuerySchema))
    query: ListExchangesQuery,
  ): Promise<ListExchangesResponse> {
    return this.service.list(ctx, query);
  }

  /**
   * Consulte un échange par son identifiant bigint décimal.
   *
   * @param ctx Contexte plateforme établi par l’authentification.
   * @param exchangeId Identifiant bigint conservé sous forme de chaîne.
   * @returns Projection expurgée de l’échange.
   */
  @Get('exchanges/:exchangeId')
  @ApiOperation({
    summary: 'Consulter un échange',
    description:
      'Retourne les champs d’audit non sensibles; les métadonnées JSON et ' +
      'les données brutes échangées restent masquées.',
  })
  @ApiParam({
    name: 'exchangeId',
    type: String,
    format: 'int64',
    description: 'Identifiant bigint décimal de l’échange.',
    example: '1842',
  })
  @ApiResponse({
    status: 200,
    description: 'Détail expurgé de l’échange.',
    type: ExchangeResponse,
  })
  @ApiResponse({ status: 400, description: 'Identifiant bigint invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({ status: 403, description: 'Permission plateforme requise.' })
  @ApiResponse({ status: 404, description: 'Échange introuvable.' })
  findById(
    @CurrentContext() ctx: RequestContext,
    @Param('exchangeId', new ZodValidationPipe(ExchangeIdSchema))
    exchangeId: string,
  ): Promise<ExchangeResponse> {
    return this.service.findById(ctx, exchangeId);
  }

  /**
   * Liste les échanges d’une connexion sans accepter de parent dans la query.
   *
   * @param ctx Contexte plateforme établi par l’authentification.
   * @param connectionId UUID parent validé par Nest.
   * @param query Filtres de page indépendants de la connexion.
   * @returns Page des échanges rattachés au parent.
   */
  @Get('connections/:connectionId/exchanges')
  @ApiOperation({
    summary: 'Lister les échanges d’une connexion',
    description:
      'Conserve la connexion parente dans l’URL et applique une pagination ' +
      'bornée au journal de cette seule connexion.',
  })
  @ApiParam({
    name: 'connectionId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID de la connexion parente.',
  })
  @ApiQuery({
    type: ListConnectionExchangesQueryDto,
    description: 'Filtres d’échange et curseur de pagination.',
  })
  @ApiResponse({
    status: 200,
    description: 'Page des échanges de la connexion.',
    type: ListExchangesResponse,
  })
  @ApiResponse({ status: 400, description: 'Identifiant ou filtre invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({ status: 403, description: 'Permission plateforme requise.' })
  listForConnection(
    @CurrentContext() ctx: RequestContext,
    @Param('connectionId', ParseUUIDPipe) connectionId: string,
    @Query(new ZodValidationPipe(ListConnectionExchangesQuerySchema))
    query: ListConnectionExchangesQuery,
  ): Promise<ListExchangesResponse> {
    return this.service.listForConnection(ctx, connectionId, query);
  }

  /**
   * Consulte un échange en vérifiant la connexion parent de l’URL.
   *
   * @param ctx Contexte plateforme établi par l’authentification.
   * @param connectionId UUID parent validé par Nest.
   * @param exchangeId Identifiant bigint de l’échange.
   * @returns Projection si l’échange appartient au parent demandé.
   */
  @Get('connections/:connectionId/exchanges/:exchangeId')
  @ApiOperation({
    summary: 'Consulter un échange d’une connexion',
    description:
      'Retourne un échange uniquement s’il est rattaché à la connexion ' +
      'parent indiquée dans le chemin.',
  })
  @ApiParam({
    name: 'connectionId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID de la connexion parente.',
  })
  @ApiParam({
    name: 'exchangeId',
    type: String,
    format: 'int64',
    description: 'Identifiant bigint décimal de l’échange.',
    example: '1842',
  })
  @ApiResponse({
    status: 200,
    description: 'Détail expurgé de l’échange.',
    type: ExchangeResponse,
  })
  @ApiResponse({ status: 400, description: 'Identifiant invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({ status: 403, description: 'Permission plateforme requise.' })
  @ApiResponse({
    status: 404,
    description: 'Échange introuvable sous ce parent.',
  })
  findForConnection(
    @CurrentContext() ctx: RequestContext,
    @Param('connectionId', ParseUUIDPipe) connectionId: string,
    @Param('exchangeId', new ZodValidationPipe(ExchangeIdSchema))
    exchangeId: string,
  ): Promise<ExchangeResponse> {
    return this.service.findForConnection(ctx, connectionId, exchangeId);
  }
}
