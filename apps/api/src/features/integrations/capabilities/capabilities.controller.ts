/**
 * Contrôleur HTTP plateforme des capacités d'intégration.
 *
 * Les opérations de lecture transversale servent les écrans d'administration;
 * la création, la modification et la suppression sont imbriquées sous la
 * connexion pour préserver explicitement la relation fournisseur-connexion.
 * Toute mutation est couverte par l'intercepteur global d'idempotence.
 */
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBody,
  ApiCookieAuth,
  ApiHeader,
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
  CapabilityResponse,
  CreateCapabilityRequest,
  CreateCapabilitySchema,
  ListCapabilitiesQueryDto,
  ListCapabilitiesQuerySchema,
  ListCapabilitiesResponse,
  UpdateCapabilityRequest,
  UpdateCapabilitySchema,
  type CreateCapabilityDto,
  type ListCapabilitiesQuery,
  type UpdateCapabilityDto,
} from './capabilities.dto';
import { CapabilitiesService } from './capabilities.service';

/**
 * Adaptateur HTTP de consultation et d'administration des capacités.
 *
 * La permission est vérifiée en plus du rôle plateforme; l'accès à une
 * connexion ou à un fournisseur ne confère pas d'accès à une autre ressource.
 */
@ApiTags('integrations/capabilities')
@ApiCookieAuth('sessionCookie')
@Controller('integrations')
@UseGuards(PlatformRoleGuard)
@RequirePermission(INTEGRATIONS_PERMISSIONS.PLATFORM_MANAGE)
export class CapabilitiesController {
  /**
   * Connecte les handlers HTTP aux règles métier de la ressource.
   *
   * @param service Service d'application des capacités.
   */
  constructor(private readonly service: CapabilitiesService) {}

  /**
   * Liste transversalement les capacités avec filtres exacts et pagination.
   *
   * @param ctx Contexte enrichi par les guards globaux.
   * @param query Filtres et curseur validés par Zod.
   * @returns Page de capacités et curseur de continuation éventuel.
   */
  @Get('capabilities')
  @ApiOperation({
    summary: 'Lister les capacités d’intégration',
    description:
      'Recherche les capacités par connexion, fournisseur, type, mode ou état. ' +
      'La pagination keyset utilise un curseur UUID opaque, car la table ne possède pas de date de création.',
  })
  @ApiQuery({
    type: ListCapabilitiesQueryDto,
    description: 'Filtres optionnels et curseur de pagination.',
  })
  @ApiResponse({
    status: 200,
    description: 'Page de capacités.',
    type: ListCapabilitiesResponse,
  })
  @ApiResponse({ status: 400, description: 'Filtre ou curseur invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme ou permission d’administration requis.',
  })
  @ApiResponse({ status: 404, description: 'Parent de filtre introuvable.' })
  list(
    @CurrentContext() ctx: RequestContext,
    @Query(new ZodValidationPipe(ListCapabilitiesQuerySchema))
    query: ListCapabilitiesQuery,
  ): Promise<ListCapabilitiesResponse> {
    return this.service.list(ctx, query);
  }

  /**
   * Consulte une capacité depuis l'index transverse plateforme.
   *
   * @param ctx Contexte enrichi par les guards globaux.
   * @param capabilityId UUID de la capacité.
   * @returns Projection publique complète.
   */
  @Get('capabilities/:capabilityId')
  @ApiOperation({
    summary: 'Consulter une capacité',
    description:
      'Retourne les paramètres de la capacité et les métadonnées non secrètes de sa connexion et de son fournisseur.',
  })
  @ApiParam({
    name: 'capabilityId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID de la capacité.',
  })
  @ApiResponse({
    status: 200,
    description: 'Détail de la capacité.',
    type: CapabilityResponse,
  })
  @ApiResponse({ status: 400, description: 'Identifiant UUID invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme ou permission d’administration requis.',
  })
  @ApiResponse({ status: 404, description: 'Capacité introuvable.' })
  findById(
    @CurrentContext() ctx: RequestContext,
    @Param('capabilityId', ParseUUIDPipe) capabilityId: string,
  ): Promise<CapabilityResponse> {
    return this.service.findById(ctx, capabilityId);
  }

  /**
   * Liste les capacités d'une connexion du fournisseur indiqué.
   *
   * @param ctx Contexte enrichi par les guards globaux.
   * @param providerId UUID du fournisseur parent.
   * @param connectionId UUID de la connexion enfant.
   * @param query Filtres et curseur validés.
   * @returns Page limitée à la relation fournisseur-connexion.
   */
  @Get('providers/:providerId/connections/:connectionId/capabilities')
  @ApiOperation({
    summary: 'Lister les capacités d’une connexion',
    description:
      'Retourne les capacités de la connexion seulement si elle appartient au fournisseur du chemin.',
  })
  @ApiParam({
    name: 'providerId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID du fournisseur parent.',
  })
  @ApiParam({
    name: 'connectionId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID de la connexion parent.',
  })
  @ApiQuery({
    type: ListCapabilitiesQueryDto,
    description: 'Taille de page, curseur et filtres de capacité.',
  })
  @ApiResponse({
    status: 200,
    description: 'Page des capacités de la connexion.',
    type: ListCapabilitiesResponse,
  })
  @ApiResponse({ status: 400, description: 'Identifiant ou filtre invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme ou permission d’administration requis.',
  })
  @ApiResponse({
    status: 404,
    description: 'Fournisseur ou connexion introuvable.',
  })
  listForConnection(
    @CurrentContext() ctx: RequestContext,
    @Param('providerId', ParseUUIDPipe) providerId: string,
    @Param('connectionId', ParseUUIDPipe) connectionId: string,
    @Query(new ZodValidationPipe(ListCapabilitiesQuerySchema))
    query: ListCapabilitiesQuery,
  ): Promise<ListCapabilitiesResponse> {
    return this.service.listForConnection(ctx, providerId, connectionId, query);
  }

  /**
   * Consulte une capacité sous ses deux parents attendus.
   *
   * @param ctx Contexte enrichi par les guards globaux.
   * @param providerId UUID du fournisseur parent.
   * @param connectionId UUID de la connexion parent.
   * @param capabilityId UUID de la capacité.
   * @returns Projection publique complète.
   */
  @Get(
    'providers/:providerId/connections/:connectionId/capabilities/:capabilityId',
  )
  @ApiOperation({
    summary: 'Consulter une capacité de connexion',
    description:
      'Retourne une capacité uniquement si elle appartient à la connexion et au fournisseur du chemin.',
  })
  @ApiParam({
    name: 'providerId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID du fournisseur parent.',
  })
  @ApiParam({
    name: 'connectionId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID de la connexion parent.',
  })
  @ApiParam({
    name: 'capabilityId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID de la capacité.',
  })
  @ApiResponse({
    status: 200,
    description: 'Détail de la capacité imbriquée.',
    type: CapabilityResponse,
  })
  @ApiResponse({ status: 400, description: 'Identifiant UUID invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme ou permission d’administration requis.',
  })
  @ApiResponse({
    status: 404,
    description: 'Capacité ou parent introuvable.',
  })
  findForConnection(
    @CurrentContext() ctx: RequestContext,
    @Param('providerId', ParseUUIDPipe) providerId: string,
    @Param('connectionId', ParseUUIDPipe) connectionId: string,
    @Param('capabilityId', ParseUUIDPipe) capabilityId: string,
  ): Promise<CapabilityResponse> {
    return this.service.findForConnection(
      ctx,
      providerId,
      connectionId,
      capabilityId,
    );
  }

  /**
   * Crée une capacité désactivée par défaut sous une connexion fournisseur.
   *
   * @param ctx Contexte enrichi par les guards globaux.
   * @param providerId UUID du fournisseur parent.
   * @param connectionId UUID de la connexion parent.
   * @param body Charge de création validée et normalisée par Zod.
   * @returns Projection complète de la capacité créée.
   */
  @Post('providers/:providerId/connections/:connectionId/capabilities')
  @ApiOperation({
    summary: 'Créer une capacité pour une connexion',
    description:
      'Configure une capacité de catalogue pour la connexion. Le mode, l’environnement et la confirmation de connexion sont validés avant insertion et par le trigger SQL.',
  })
  @ApiParam({
    name: 'providerId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID du fournisseur parent.',
  })
  @ApiParam({
    name: 'connectionId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID de la connexion parent.',
  })
  @ApiBody({
    type: CreateCapabilityRequest,
    description: 'Type de capacité et paramètres d’exécution.',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Clé requise par l’intercepteur global pour les mutations.',
    example: 'create-dgi-payment-collect-capability',
  })
  @ApiResponse({
    status: 201,
    description: 'Capacité créée.',
    type: CapabilityResponse,
  })
  @ApiResponse({ status: 400, description: 'Données ou mode incompatibles.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme ou permission d’administration requis.',
  })
  @ApiResponse({
    status: 404,
    description: 'Fournisseur, connexion ou type de capacité introuvable.',
  })
  @ApiResponse({
    status: 409,
    description: 'Une capacité existe déjà pour ce type et cette connexion.',
  })
  create(
    @CurrentContext() ctx: RequestContext,
    @Param('providerId', ParseUUIDPipe) providerId: string,
    @Param('connectionId', ParseUUIDPipe) connectionId: string,
    @Body(new ZodValidationPipe(CreateCapabilitySchema))
    body: CreateCapabilityDto,
  ): Promise<CapabilityResponse> {
    return this.service.create(ctx, providerId, connectionId, body);
  }

  /**
   * Modifie les paramètres mutables d'une capacité existante.
   *
   * @param ctx Contexte enrichi par les guards globaux.
   * @param providerId UUID du fournisseur parent.
   * @param connectionId UUID de la connexion parent.
   * @param capabilityId UUID de la capacité à modifier.
   * @param body Patch partiel validé par Zod.
   * @returns Projection complète après modification.
   */
  @Patch(
    'providers/:providerId/connections/:connectionId/capabilities/:capabilityId',
  )
  @ApiOperation({
    summary: 'Modifier une capacité de connexion',
    description:
      'Met à jour les paramètres d’exécution; le code de capacité est immuable afin de conserver la cohérence des routes qui y font référence.',
  })
  @ApiParam({
    name: 'providerId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID du fournisseur parent.',
  })
  @ApiParam({
    name: 'connectionId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID de la connexion parent.',
  })
  @ApiParam({
    name: 'capabilityId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID de la capacité.',
  })
  @ApiBody({
    type: UpdateCapabilityRequest,
    description: 'Un ou plusieurs paramètres modifiables.',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Clé requise par l’intercepteur global pour les mutations.',
    example: 'update-dgi-payment-collect-capability',
  })
  @ApiResponse({
    status: 200,
    description: 'Capacité mise à jour.',
    type: CapabilityResponse,
  })
  @ApiResponse({ status: 400, description: 'Données ou mode incompatibles.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme ou permission d’administration requis.',
  })
  @ApiResponse({
    status: 404,
    description: 'Capacité ou parent introuvable.',
  })
  update(
    @CurrentContext() ctx: RequestContext,
    @Param('providerId', ParseUUIDPipe) providerId: string,
    @Param('connectionId', ParseUUIDPipe) connectionId: string,
    @Param('capabilityId', ParseUUIDPipe) capabilityId: string,
    @Body(new ZodValidationPipe(UpdateCapabilitySchema))
    body: UpdateCapabilityDto,
  ): Promise<CapabilityResponse> {
    return this.service.update(
      ctx,
      providerId,
      connectionId,
      capabilityId,
      body,
    );
  }

  /**
   * Supprime une capacité désactivée et sans route dépendante.
   *
   * @param ctx Contexte enrichi par les guards globaux.
   * @param providerId UUID du fournisseur parent.
   * @param connectionId UUID de la connexion parent.
   * @param capabilityId UUID de la capacité à supprimer.
   */
  @Delete(
    'providers/:providerId/connections/:connectionId/capabilities/:capabilityId',
  )
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Supprimer une capacité inutilisée',
    description:
      'Refuse les capacités actives et les capacités référencées par une route; les contraintes FK demeurent la dernière protection.',
  })
  @ApiParam({
    name: 'providerId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID du fournisseur parent.',
  })
  @ApiParam({
    name: 'connectionId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID de la connexion parent.',
  })
  @ApiParam({
    name: 'capabilityId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID de la capacité.',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Clé requise par l’intercepteur global pour les mutations.',
    example: 'delete-unused-dgi-payment-collect-capability',
  })
  @ApiResponse({ status: 204, description: 'Capacité supprimée.' })
  @ApiResponse({ status: 400, description: 'Identifiant UUID invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme ou permission d’administration requis.',
  })
  @ApiResponse({ status: 404, description: 'Capacité ou parent introuvable.' })
  @ApiResponse({
    status: 409,
    description: 'La capacité est active ou référencée par une route.',
  })
  async delete(
    @CurrentContext() ctx: RequestContext,
    @Param('providerId', ParseUUIDPipe) providerId: string,
    @Param('connectionId', ParseUUIDPipe) connectionId: string,
    @Param('capabilityId', ParseUUIDPipe) capabilityId: string,
  ): Promise<void> {
    await this.service.delete(ctx, providerId, connectionId, capabilityId);
  }
}
