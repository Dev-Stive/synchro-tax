/**
 * Contrôleur HTTP plateforme des connexions d'intégration.
 *
 * Les routes transversales servent à la découverte; les opérations d'écriture
 * conservent le fournisseur parent dans leur URI. Le rôle plateforme et la
 * permission seedée `platform.manage_integrations` protègent tous les handlers.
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
  ConnectionResponse,
  CreateConnectionRequest,
  CreateConnectionSchema,
  ListConnectionsQueryDto,
  ListConnectionsQuerySchema,
  ListConnectionsResponse,
  UpdateConnectionRequest,
  UpdateConnectionSchema,
  type CreateConnectionDto,
  type ListConnectionsQuery,
  type UpdateConnectionDto,
} from './connections.dto';
import { ConnectionsService } from './connections.service';

/**
 * Adaptateur HTTP de consultation et d'administration des connexions.
 *
 * Les secrets sont transmis uniquement dans les corps d'écriture; les
 * réponses utilisent `ConnectionResponse`, qui ne contient ni secret en
 * clair ni référence Vault.
 */
@ApiTags('integrations/connections')
@ApiCookieAuth('sessionCookie')
@Controller('integrations')
@UseGuards(PlatformRoleGuard)
@RequirePermission(INTEGRATIONS_PERMISSIONS.PLATFORM_MANAGE)
export class ConnectionsController {
  /**
   * Connecte les handlers HTTP aux règles d'application.
   *
   * @param service Service métier du cycle de vie des connexions.
   */
  constructor(private readonly service: ConnectionsService) {}

  /**
   * Liste transversalement les connexions avec filtres et pagination.
   *
   * @param ctx Contexte enrichi par les guards globaux.
   * @param query Filtres et curseur validés par Zod.
   * @returns Page publique de connexions.
   */
  @Get('connections')
  @ApiOperation({
    summary: 'Lister les connexions d’intégration',
    description:
      'Recherche les connexions globales par fournisseur, code ou libellé, ' +
      'avec filtres et pagination keyset. Aucun secret ni identifiant Vault n’est exposé.',
  })
  @ApiQuery({
    type: ListConnectionsQueryDto,
    description: 'Filtres optionnels et curseur de pagination.',
  })
  @ApiResponse({
    status: 200,
    description: 'Page de connexions.',
    type: ListConnectionsResponse,
  })
  @ApiResponse({ status: 400, description: 'Filtre ou curseur invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme ou permission d’administration requis.',
  })
  list(
    @CurrentContext() ctx: RequestContext,
    @Query(new ZodValidationPipe(ListConnectionsQuerySchema))
    query: ListConnectionsQuery,
  ): Promise<ListConnectionsResponse> {
    return this.service.list(ctx, query);
  }

  /**
   * Consulte une connexion par UUID depuis l'index plateforme.
   *
   * @param ctx Contexte enrichi par les guards globaux.
   * @param connectionId UUID global de la connexion.
   * @returns Projection publique complète.
   */
  @Get('connections/:connectionId')
  @ApiOperation({
    summary: 'Consulter une connexion',
    description:
      'Retourne les paramètres non sensibles d’une connexion et un indicateur ' +
      'de présence du secret, jamais le secret ou sa référence Vault.',
  })
  @ApiParam({
    name: 'connectionId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID de la connexion.',
  })
  @ApiResponse({
    status: 200,
    description: 'Détail de la connexion.',
    type: ConnectionResponse,
  })
  @ApiResponse({ status: 400, description: 'Identifiant UUID invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme ou permission d’administration requis.',
  })
  @ApiResponse({ status: 404, description: 'Connexion introuvable.' })
  findById(
    @CurrentContext() ctx: RequestContext,
    @Param('connectionId', ParseUUIDPipe) connectionId: string,
  ): Promise<ConnectionResponse> {
    return this.service.findById(ctx, connectionId);
  }

  /**
   * Liste les connexions d'un fournisseur donné.
   *
   * @param ctx Contexte enrichi par les guards globaux.
   * @param providerId UUID du fournisseur parent.
   * @param query Filtres et curseur validés par Zod.
   * @returns Page limitée au fournisseur du chemin.
   */
  @Get('providers/:providerId/connections')
  @ApiOperation({
    summary: 'Lister les connexions d’un fournisseur',
    description:
      'Retourne uniquement les connexions du fournisseur parent, avec les mêmes ' +
      'filtres et curseurs que l’index transversal.',
  })
  @ApiParam({
    name: 'providerId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID du fournisseur parent.',
  })
  @ApiQuery({
    type: ListConnectionsQueryDto,
    description: 'Filtres optionnels et curseur de pagination.',
  })
  @ApiResponse({
    status: 200,
    description: 'Page des connexions du fournisseur.',
    type: ListConnectionsResponse,
  })
  @ApiResponse({ status: 400, description: 'Identifiant ou filtre invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme ou permission d’administration requis.',
  })
  @ApiResponse({ status: 404, description: 'Fournisseur introuvable.' })
  listForProvider(
    @CurrentContext() ctx: RequestContext,
    @Param('providerId', ParseUUIDPipe) providerId: string,
    @Query(new ZodValidationPipe(ListConnectionsQuerySchema))
    query: ListConnectionsQuery,
  ): Promise<ListConnectionsResponse> {
    return this.service.listForProvider(ctx, providerId, query);
  }

  /**
   * Consulte une connexion en vérifiant le fournisseur parent de l'URI.
   *
   * @param ctx Contexte enrichi par les guards globaux.
   * @param providerId UUID du fournisseur parent.
   * @param connectionId UUID de la connexion.
   * @returns Détail public de la connexion enfant.
   */
  @Get('providers/:providerId/connections/:connectionId')
  @ApiOperation({
    summary: 'Consulter une connexion d’un fournisseur',
    description:
      'Retourne une connexion seulement si elle appartient au fournisseur ' +
      'du chemin; les références Vault restent privées.',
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
    description: 'Identifiant UUID de la connexion enfant.',
  })
  @ApiResponse({
    status: 200,
    description: 'Détail de la connexion du fournisseur.',
    type: ConnectionResponse,
  })
  @ApiResponse({ status: 400, description: 'Identifiant UUID invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme ou permission d’administration requis.',
  })
  @ApiResponse({ status: 404, description: 'Connexion ou parent introuvable.' })
  findForProvider(
    @CurrentContext() ctx: RequestContext,
    @Param('providerId', ParseUUIDPipe) providerId: string,
    @Param('connectionId', ParseUUIDPipe) connectionId: string,
  ): Promise<ConnectionResponse> {
    return this.service.findById(ctx, connectionId, providerId);
  }

  /**
   * Crée une connexion rattachée au fournisseur du chemin.
   *
   * L'intercepteur global impose `Idempotency-Key`; le credential facultatif
   * est placé dans Vault et n'apparaît pas dans la réponse.
   *
   * @param ctx Contexte enrichi par les guards globaux.
   * @param providerId UUID du fournisseur parent.
   * @param body Données de création validées et complétées par Zod.
   * @returns Projection publique de la nouvelle connexion.
   */
  @Post('providers/:providerId/connections')
  @ApiOperation({
    summary: 'Créer une connexion pour un fournisseur',
    description:
      'Crée une connexion désactivée par défaut. Un secret fourni est stocké ' +
      'dans Vault avant la persistance; son plaintext et sa référence ne sont jamais renvoyés.',
  })
  @ApiParam({
    name: 'providerId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID du fournisseur parent.',
  })
  @ApiBody({
    type: CreateConnectionRequest,
    description: 'Paramètres non secrets et credential facultatif.',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Clé requise par l’intercepteur global pour les mutations.',
    example: 'create-dgi-cm-production-connection',
  })
  @ApiResponse({
    status: 201,
    description: 'Connexion créée.',
    type: ConnectionResponse,
  })
  @ApiResponse({
    status: 400,
    description: 'Données invalides ou preuve de production manquante.',
  })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme ou permission d’administration requis.',
  })
  @ApiResponse({ status: 404, description: 'Fournisseur introuvable.' })
  @ApiResponse({
    status: 409,
    description: 'Code ou connexion principale déjà utilisé.',
  })
  @ApiResponse({
    status: 503,
    description:
      'Vault est indisponible ou le nettoyage compensatoire a échoué.',
  })
  create(
    @CurrentContext() ctx: RequestContext,
    @Param('providerId', ParseUUIDPipe) providerId: string,
    @Body(new ZodValidationPipe(CreateConnectionSchema))
    body: CreateConnectionDto,
  ): Promise<ConnectionResponse> {
    return this.service.create(ctx, providerId, body);
  }

  /**
   * Modifie une connexion en conservant son fournisseur parent dans l'URI.
   *
   * @param ctx Contexte enrichi par les guards globaux.
   * @param providerId UUID du fournisseur parent.
   * @param connectionId UUID de la connexion à modifier.
   * @param body Patch non vide validé par Zod.
   * @returns Projection publique actualisée.
   */
  @Patch('providers/:providerId/connections/:connectionId')
  @ApiOperation({
    summary: 'Modifier une connexion',
    description:
      'Applique un patch partiel. Un nouveau secret fait tourner le credential; ' +
      'l’omission conserve le secret actuel. La suppression passe par la route dédiée.',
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
    description: 'Identifiant UUID de la connexion.',
  })
  @ApiBody({
    type: UpdateConnectionRequest,
    description: 'Un ou plusieurs champs mutables de la connexion.',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Clé requise par l’intercepteur global pour les mutations.',
    example: 'update-dgi-cm-production-connection-2026-09',
  })
  @ApiResponse({
    status: 200,
    description: 'Connexion mise à jour.',
    type: ConnectionResponse,
  })
  @ApiResponse({
    status: 400,
    description: 'Patch invalide ou preuve de production manquante.',
  })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme ou permission d’administration requis.',
  })
  @ApiResponse({ status: 404, description: 'Connexion introuvable.' })
  @ApiResponse({
    status: 409,
    description: 'Code ou connexion principale déjà utilisé.',
  })
  @ApiResponse({ status: 503, description: 'Vault est indisponible.' })
  update(
    @CurrentContext() ctx: RequestContext,
    @Param('providerId', ParseUUIDPipe) providerId: string,
    @Param('connectionId', ParseUUIDPipe) connectionId: string,
    @Body(new ZodValidationPipe(UpdateConnectionSchema))
    body: UpdateConnectionDto,
  ): Promise<ConnectionResponse> {
    return this.service.update(ctx, providerId, connectionId, body);
  }

  /**
   * Révoque le secret Vault d'une connexion désactivée.
   *
   * Cette opération est distincte du patch pour rendre visible le cycle de
   * vie du credential et permettre au service une compensation explicite.
   *
   * @param ctx Contexte enrichi par les guards globaux.
   * @param providerId UUID du fournisseur parent.
   * @param connectionId UUID de la connexion.
   * @returns Réponse sans contenu après révocation.
   */
  @Delete('providers/:providerId/connections/:connectionId/secret')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Révoquer le credential d’une connexion désactivée',
    description:
      'Supprime le secret de Vault et efface sa référence après désactivation; ' +
      'la valeur en clair n’est jamais retournée.',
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
    description: 'Identifiant UUID de la connexion.',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Clé requise par l’intercepteur global pour les mutations.',
    example: 'revoke-dgi-cm-production-credential',
  })
  @ApiResponse({ status: 204, description: 'Credential révoqué.' })
  @ApiResponse({ status: 400, description: 'Identifiant UUID invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme ou permission d’administration requis.',
  })
  @ApiResponse({ status: 404, description: 'Connexion introuvable.' })
  @ApiResponse({
    status: 409,
    description:
      'La connexion est active ou son secret a changé simultanément.',
  })
  @ApiResponse({
    status: 503,
    description: 'Vault est indisponible ou la compensation a échoué.',
  })
  async removeSecret(
    @CurrentContext() ctx: RequestContext,
    @Param('providerId', ParseUUIDPipe) providerId: string,
    @Param('connectionId', ParseUUIDPipe) connectionId: string,
  ): Promise<void> {
    await this.service.removeSecret(ctx, providerId, connectionId);
  }

  /**
   * Supprime une connexion uniquement après désactivation et révocation du secret.
   *
   * Les clés étrangères refusent la suppression tant que des capacités,
   * routes ou prestataires de paiement dépendent de la connexion.
   *
   * @param ctx Contexte enrichi par les guards globaux.
   * @param providerId UUID du fournisseur parent.
   * @param connectionId UUID de la connexion.
   * @returns Réponse sans contenu après suppression.
   */
  @Delete('providers/:providerId/connections/:connectionId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Supprimer une connexion inutilisée',
    description:
      'La connexion doit être désactivée et sans secret; les clés étrangères ' +
      'préservent les ressources dépendantes.',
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
    description: 'Identifiant UUID de la connexion.',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Clé requise par l’intercepteur global pour les mutations.',
    example: 'delete-unused-dgi-cm-connection',
  })
  @ApiResponse({ status: 204, description: 'Connexion supprimée.' })
  @ApiResponse({ status: 400, description: 'Identifiant UUID invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme ou permission d’administration requis.',
  })
  @ApiResponse({ status: 404, description: 'Connexion introuvable.' })
  @ApiResponse({
    status: 409,
    description:
      'Connexion activée, secret présent ou ressources dépendantes existantes.',
  })
  async delete(
    @CurrentContext() ctx: RequestContext,
    @Param('providerId', ParseUUIDPipe) providerId: string,
    @Param('connectionId', ParseUUIDPipe) connectionId: string,
  ): Promise<void> {
    await this.service.delete(ctx, providerId, connectionId);
  }
}
