/**
 * Contrôleur HTTP d’administration du catalogue global des fournisseurs.
 *
 * Les routes sont sous `/v1/integrations/providers`; l’accès est limité au
 * rôle plateforme et à la permission seedée `platform.manage_integrations`.
 * Toute validation d’entrée est exécutée par les schémas Zod; les DTO de
 * classe documentent explicitement le contrat Swagger correspondant.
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
  CreateProviderRequest,
  CreateProviderSchema,
  ListProvidersQueryDto,
  ListProvidersQuerySchema,
  ListProvidersResponseDto,
  ProviderResponse,
  UpdateProviderRequest,
  UpdateProviderSchema,
  type CreateProviderDto,
  type ListProvidersQuery,
  type UpdateProviderDto,
} from './providers.dto';
import { ProvidersService } from './providers.service';

/**
 * Adaptateur HTTP des opérations de consultation et d’administration des
 * fournisseurs d’intégration détenus par la plateforme.
 *
 * `PlatformRoleGuard` vérifie le rôle actif de plateforme. Le guard global
 * `PermissionsGuard` lit ensuite la permission déclarée par
 * `@RequirePermission`; aucune autorisation n’est confiée au client web.
 */
@ApiTags('integrations/providers')
@ApiCookieAuth('sessionCookie')
@Controller('integrations/providers')
@UseGuards(PlatformRoleGuard)
@RequirePermission(INTEGRATIONS_PERMISSIONS.PLATFORM_MANAGE)
export class ProvidersController {
  /**
   * Connecte les handlers HTTP au service d’application.
   *
   * @param service Service métier du catalogue fournisseur.
   */
  constructor(private readonly service: ProvidersService) {}

  /**
   * Retourne une page du catalogue, filtrable par recherche et propriétés.
   *
   * @param ctx Contexte enrichi par les guards globaux.
   * @param query Paramètres validés de recherche, filtre et pagination.
   * @returns Une page `items` et un curseur de continuation éventuel.
   */
  @Get()
  @ApiOperation({
    summary: 'Lister les fournisseurs d’intégration',
    description:
      'Recherche le catalogue plateforme par code ou nom, avec filtres ' +
      'et pagination keyset. Les résultats incluent les fournisseurs ' +
      'publics et privés visibles par l’administration.',
  })
  @ApiQuery({
    type: ListProvidersQueryDto,
    description: 'Filtres optionnels et curseur de pagination.',
  })
  @ApiResponse({
    status: 200,
    description: 'Page du catalogue fournisseur.',
    type: ListProvidersResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Filtre ou curseur invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme ou permission d’administration requis.',
  })
  list(
    @CurrentContext() ctx: RequestContext,
    @Query(new ZodValidationPipe(ListProvidersQuerySchema))
    query: ListProvidersQuery,
  ): Promise<ListProvidersResponseDto> {
    return this.service.list(ctx, query);
  }

  /**
   * Lit la fiche complète d’un fournisseur à partir de son UUID.
   *
   * @param ctx Contexte enrichi par les guards globaux.
   * @param providerId UUID du fournisseur.
   * @returns Projection publique complète du fournisseur.
   */
  @Get(':providerId')
  @ApiOperation({
    summary: 'Consulter un fournisseur d’intégration',
    description:
      'Retourne les métadonnées du fournisseur, son état de preuve API et ' +
      'les informations de catalogue. Aucun secret de connexion n’est exposé.',
  })
  @ApiParam({
    name: 'providerId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID du fournisseur.',
  })
  @ApiResponse({
    status: 200,
    description: 'Fiche du fournisseur.',
    type: ProviderResponse,
  })
  @ApiResponse({ status: 400, description: 'Identifiant UUID invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme ou permission d’administration requis.',
  })
  @ApiResponse({ status: 404, description: 'Fournisseur introuvable.' })
  findById(
    @CurrentContext() ctx: RequestContext,
    @Param('providerId', ParseUUIDPipe) providerId: string,
  ): Promise<ProviderResponse> {
    return this.service.findById(ctx, providerId);
  }

  /**
   * Ajoute un fournisseur au catalogue global.
   *
   * L’intercepteur global d’idempotence exige l’en-tête `Idempotency-Key`.
   * Le schéma Zod applique les contraintes métier avant toute écriture SQL.
   *
   * @param ctx Contexte enrichi par les guards globaux.
   * @param body Données de création validées et complétées par leurs défauts.
   * @returns Fiche du fournisseur nouvellement créée.
   */
  @Post()
  @ApiOperation({
    summary: 'Créer un fournisseur d’intégration',
    description:
      'Ajoute une entrée globale au catalogue. Une disponibilité API ' +
      'connue doit être appuyée par au moins une URL de preuve HTTPS.',
  })
  @ApiBody({
    type: CreateProviderRequest,
    description: 'Champs du fournisseur à créer.',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Clé requise par l’intercepteur global pour les mutations.',
    example: 'create-provider-tax-portal-cm-2026-01',
  })
  @ApiResponse({
    status: 201,
    description: 'Fournisseur créé.',
    type: ProviderResponse,
  })
  @ApiResponse({ status: 400, description: 'Données ou preuves invalides.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme ou permission d’administration requis.',
  })
  @ApiResponse({
    status: 409,
    description: 'Le code fournisseur est déjà utilisé.',
  })
  create(
    @CurrentContext() ctx: RequestContext,
    @Body(new ZodValidationPipe(CreateProviderSchema))
    body: CreateProviderDto,
  ): Promise<ProviderResponse> {
    return this.service.create(ctx, body);
  }

  /**
   * Modifie uniquement les propriétés explicitement transmises.
   *
   * Une valeur `null` efface les propriétés nullable. La cohérence entre le
   * niveau de preuve final et la liste d’URLs est évaluée sur l’état fusionné.
   *
   * @param ctx Contexte enrichi par les guards globaux.
   * @param providerId UUID du fournisseur à modifier.
   * @param body Patch validé; au moins une propriété doit être fournie.
   * @returns Projection mise à jour du fournisseur.
   */
  @Patch(':providerId')
  @ApiOperation({
    summary: 'Modifier un fournisseur d’intégration',
    description:
      'Applique un patch partiel non vide. Les champs nullables peuvent ' +
      'être effacés en transmettant explicitement null.',
  })
  @ApiParam({
    name: 'providerId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID du fournisseur.',
  })
  @ApiBody({
    type: UpdateProviderRequest,
    description: 'Champs fournisseur à remplacer.',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Clé requise par l’intercepteur global pour les mutations.',
    example: 'update-provider-tax-portal-cm-2026-01',
  })
  @ApiResponse({
    status: 200,
    description: 'Fournisseur mis à jour.',
    type: ProviderResponse,
  })
  @ApiResponse({ status: 400, description: 'Patch ou preuves invalides.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme ou permission d’administration requis.',
  })
  @ApiResponse({ status: 404, description: 'Fournisseur introuvable.' })
  @ApiResponse({
    status: 409,
    description: 'Le nouveau code fournisseur est déjà utilisé.',
  })
  @ApiResponse({
    status: 422,
    description: 'Une contrainte de cohérence du fournisseur est violée.',
  })
  update(
    @CurrentContext() ctx: RequestContext,
    @Param('providerId', ParseUUIDPipe) providerId: string,
    @Body(new ZodValidationPipe(UpdateProviderSchema))
    body: UpdateProviderDto,
  ): Promise<ProviderResponse> {
    return this.service.update(ctx, providerId, body);
  }

  /**
   * Supprime un fournisseur inutilisé sans supprimer ses ressources enfants.
   *
   * Les clés étrangères existantes protègent les connexions, plans,
   * souscriptions et autres références métier. Toute dépendance restante est
   * traduite en conflit 409 sûr par le dépôt.
   *
   * @param ctx Contexte enrichi par les guards globaux.
   * @param providerId UUID du fournisseur à supprimer.
   * @returns Réponse vide lorsque la suppression est terminée.
   */
  @Delete(':providerId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Supprimer un fournisseur inutilisé',
    description:
      'Supprime uniquement la ligne fournisseur. Les clés étrangères ' +
      'empêchent la suppression si une connexion, un plan ou une autre ' +
      'ressource la référence; les enfants ne sont jamais supprimés en cascade.',
  })
  @ApiParam({
    name: 'providerId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID du fournisseur.',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Clé requise par l’intercepteur global pour les mutations.',
    example: 'delete-provider-tax-portal-cm-2026-01',
  })
  @ApiResponse({ status: 204, description: 'Fournisseur supprimé.' })
  @ApiResponse({ status: 400, description: 'Identifiant UUID invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme ou permission d’administration requis.',
  })
  @ApiResponse({
    status: 404,
    description: 'Fournisseur introuvable.',
  })
  @ApiResponse({
    status: 409,
    description:
      'Le fournisseur est référencé par une connexion, un plan ou une autre ressource.',
  })
  async delete(
    @CurrentContext() ctx: RequestContext,
    @Param('providerId', ParseUUIDPipe) providerId: string,
  ): Promise<void> {
    await this.service.delete(ctx, providerId);
  }
}
