/**
 * Contrôleurs HTTP des routes plateforme et organisationnelles.
 *
 * Les deux contrôleurs séparent les URL, permissions, contrats de validation
 * et méthodes de service afin d’empêcher tout mélange de portées.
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
import { OrganizationGuard } from '../../../common/guards/organization.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { PlatformRoleGuard } from '../../../common/guards/platform-role.guard';
import { SessionGuard } from '../../../common/guards/session.guard';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import { INTEGRATIONS_PERMISSIONS } from '../integrations.permissions';
import {
  CreateOrganizationIntegrationRouteRequest,
  CreateOrganizationIntegrationRouteSchema,
  CreatePlatformIntegrationRouteRequest,
  CreatePlatformIntegrationRouteSchema,
  IntegrationRouteResponse,
  ListIntegrationRoutesResponse,
  ListOrganizationIntegrationRoutesQueryDto,
  ListOrganizationIntegrationRoutesQuerySchema,
  ListPlatformIntegrationRoutesQueryDto,
  ListPlatformIntegrationRoutesQuerySchema,
  UpdateOrganizationIntegrationRouteRequest,
  UpdateOrganizationIntegrationRouteSchema,
  UpdatePlatformIntegrationRouteRequest,
  UpdatePlatformIntegrationRouteSchema,
  type CreateOrganizationIntegrationRouteDto,
  type CreatePlatformIntegrationRouteDto,
  type ListOrganizationIntegrationRoutesQuery,
  type ListPlatformIntegrationRoutesQuery,
  type UpdateOrganizationIntegrationRouteDto,
  type UpdatePlatformIntegrationRouteDto,
} from './routes.dto';
import { IntegrationRoutesService } from './routes.service';

/**
 * API d’administration des routes d’intégration de la plateforme.
 *
 * Ce contrôleur ne consulte et ne modifie que les routes `platform` et
 * `country`. Les prédicats SQL et la politique RLS de la migration 0060
 * imposent la même limite sous la couche HTTP.
 */
@ApiTags('integrations/routes')
@ApiCookieAuth('sessionCookie')
@Controller('integrations/routes')
@UseGuards(PlatformRoleGuard)
@RequirePermission(INTEGRATIONS_PERMISSIONS.PLATFORM_MANAGE)
export class PlatformIntegrationRoutesController {
  /**
   * @param service Service applicatif séparant les opérations par portée.
   */
  constructor(private readonly service: IntegrationRoutesService) {}

  /**
   * Liste les routes plateforme et pays avec pagination keyset par UUID.
   *
   * @param ctx Contexte plateforme authentifié fourni par les guards.
   * @param query Filtres de route et paramètres de page validés.
   * @returns Enveloppe publique paginée.
   */
  @Get()
  @ApiOperation({
    summary: 'Lister les routes d’intégration de la plateforme',
    description:
      'Retourne exclusivement les routes globales et par pays; les routes ' +
      'appartenant à une organisation ne sont pas incluses.',
  })
  @ApiQuery({ type: ListPlatformIntegrationRoutesQueryDto })
  @ApiResponse({
    status: 200,
    description: 'Page de routes de plateforme.',
    type: ListIntegrationRoutesResponse,
  })
  @ApiResponse({ status: 400, description: 'Filtre ou curseur invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme et permission de gestion requis.',
  })
  list(
    @CurrentContext() ctx: RequestContext,
    @Query(new ZodValidationPipe(ListPlatformIntegrationRoutesQuerySchema))
    query: ListPlatformIntegrationRoutesQuery,
  ): Promise<{ items: IntegrationRouteResponse[]; nextCursor: string | null }> {
    return this.service.listPlatform(ctx, query);
  }

  /**
   * Charge une route plateforme/pays sans révéler les lignes organisationnelles.
   *
   * @param ctx Contexte plateforme authentifié.
   * @param id UUID de route issu de l’URL.
   * @returns Projection publique de la route.
   */
  @Get(':id')
  @ApiOperation({
    summary: 'Consulter une route de plateforme',
    description:
      'Retourne une route globale ou par pays. Une route d’organisation ' +
      'est traitée comme introuvable.',
  })
  @ApiParam({
    name: 'id',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID de la route plateforme ou pays.',
    example: '86f4a16d-f7df-48ef-a3a1-a62903ebda21',
  })
  @ApiResponse({
    status: 200,
    description: 'Détail de la route.',
    type: IntegrationRouteResponse,
  })
  @ApiResponse({ status: 400, description: 'Identifiant UUID invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({ status: 403, description: 'Permission plateforme requise.' })
  @ApiResponse({ status: 404, description: 'Route introuvable.' })
  findById(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<IntegrationRouteResponse> {
    return this.service.findPlatformById(ctx, id);
  }

  /**
   * Crée une route globale ou pays. L’intercepteur global d’idempotence
   * exige l’en-tête `Idempotency-Key` avant l’exécution du handler.
   *
   * @param ctx Contexte plateforme authentifié.
   * @param dto Définition de route validée pour la portée demandée.
   * @returns Projection de la route nouvellement enregistrée.
   */
  @Post()
  @ApiOperation({
    summary: 'Créer une route de plateforme',
    description:
      'Crée une route globale ou pays. La portée organisation est exclue; ' +
      'le pays est obligatoire uniquement pour une portée pays.',
  })
  @ApiBody({ type: CreatePlatformIntegrationRouteRequest })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Clé requise par l’intercepteur global d’idempotence.',
  })
  @ApiResponse({
    status: 201,
    description: 'Route créée.',
    type: IntegrationRouteResponse,
  })
  @ApiResponse({ status: 400, description: 'Données ou portée invalides.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({ status: 403, description: 'Permission plateforme requise.' })
  @ApiResponse({
    status: 409,
    description: 'Une route de même priorité existe dans cette portée.',
  })
  @ApiResponse({ status: 422, description: 'Référence de capacité invalide.' })
  create(
    @CurrentContext() ctx: RequestContext,
    @Body(new ZodValidationPipe(CreatePlatformIntegrationRouteSchema))
    dto: CreatePlatformIntegrationRouteDto,
  ): Promise<IntegrationRouteResponse> {
    return this.service.createPlatform(ctx, dto);
  }

  /**
   * Modifie partiellement une route plateforme/pays. Sa portée est immuable
   * et le code pays doit rester cohérent avec cette portée.
   *
   * @param ctx Contexte plateforme authentifié.
   * @param id UUID de route issu de l’URL.
   * @param dto Patch non vide validé.
   * @returns Projection de la route modifiée.
   */
  @Patch(':id')
  @ApiOperation({
    summary: 'Modifier une route de plateforme',
    description:
      'Applique un patch non vide. La portée ne peut pas devenir une route ' +
      'organisationnelle; les références restent soumises aux contraintes DB.',
  })
  @ApiParam({
    name: 'id',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID de la route plateforme ou pays.',
    example: '86f4a16d-f7df-48ef-a3a1-a62903ebda21',
  })
  @ApiBody({ type: UpdatePlatformIntegrationRouteRequest })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Clé requise par l’intercepteur global d’idempotence.',
  })
  @ApiResponse({
    status: 200,
    description: 'Route modifiée.',
    type: IntegrationRouteResponse,
  })
  @ApiResponse({ status: 400, description: 'Patch ou portée invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({ status: 403, description: 'Permission plateforme requise.' })
  @ApiResponse({ status: 404, description: 'Route introuvable.' })
  @ApiResponse({ status: 409, description: 'Priorité de route déjà utilisée.' })
  @ApiResponse({ status: 422, description: 'Référence de capacité invalide.' })
  update(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdatePlatformIntegrationRouteSchema))
    dto: UpdatePlatformIntegrationRouteDto,
  ): Promise<IntegrationRouteResponse> {
    return this.service.updatePlatform(ctx, id, dto);
  }

  /**
   * Supprime une route plateforme/pays. Les clés étrangères refusent la
   * suppression si une autre ressource persistée la référence.
   *
   * @param ctx Contexte plateforme authentifié.
   * @param id UUID de route issu de l’URL.
   * @returns Aucun contenu après une suppression réussie.
   */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Supprimer une route de plateforme',
    description:
      'Supprime uniquement une route globale ou pays et ne contourne aucune ' +
      'référence étrangère existante.',
  })
  @ApiParam({
    name: 'id',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID de la route plateforme ou pays.',
    example: '86f4a16d-f7df-48ef-a3a1-a62903ebda21',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Clé requise par l’intercepteur global d’idempotence.',
  })
  @ApiResponse({ status: 204, description: 'Route supprimée.' })
  @ApiResponse({ status: 400, description: 'Identifiant UUID invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({ status: 403, description: 'Permission plateforme requise.' })
  @ApiResponse({ status: 404, description: 'Route introuvable.' })
  @ApiResponse({
    status: 409,
    description: 'Une ressource référence cette route.',
  })
  async delete(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.service.deletePlatform(ctx, id);
  }
}

/**
 * Routes appartenant à l’organisation active de la session authentifiée.
 *
 * L’URL ne contient aucun sélecteur d’organisation. `OrganizationGuard`
 * établit `RequestContext.organizationId` depuis l’appartenance de session;
 * les schémas DTO stricts refusent les champs client `organizationId` et
 * `routeScope`.
 */
@ApiTags('integrations/organization/routes')
@ApiCookieAuth('sessionCookie')
@Controller('integrations/organization/routes')
@UseGuards(SessionGuard, OrganizationGuard, PermissionsGuard)
@RequirePermission(INTEGRATIONS_PERMISSIONS.ORGANIZATION_MANAGE)
export class OrganizationIntegrationRoutesController {
  /**
   * @param service Service applicatif séparant les opérations par portée.
   */
  constructor(private readonly service: IntegrationRoutesService) {}

  /**
   * Liste uniquement les routes appartenant à l’organisation de session.
   *
   * @param ctx Contexte enrichi par `SessionGuard` et `OrganizationGuard`.
   * @param query Filtres sans propriété et paramètres de page validés.
   * @returns Page des routes organisationnelles.
   */
  @Get()
  @ApiOperation({
    summary: 'Lister les routes de l’organisation active',
    description:
      'La propriété est dérivée de la session authentifiée; aucun identifiant ' +
      'd’organisation n’est accepté dans le chemin ou les filtres.',
  })
  @ApiQuery({ type: ListOrganizationIntegrationRoutesQueryDto })
  @ApiResponse({
    status: 200,
    description: 'Page de routes organisationnelles.',
    type: ListIntegrationRoutesResponse,
  })
  @ApiResponse({ status: 400, description: 'Filtre ou curseur invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Appartenance active et permission organisation requises.',
  })
  list(
    @CurrentContext() ctx: RequestContext,
    @Query(new ZodValidationPipe(ListOrganizationIntegrationRoutesQuerySchema))
    query: ListOrganizationIntegrationRoutesQuery,
  ): Promise<{ items: IntegrationRouteResponse[]; nextCursor: string | null }> {
    return this.service.listOrganization(ctx, query);
  }

  /**
   * Charge une route uniquement si elle appartient à l’organisation active.
   *
   * @param ctx Contexte enrichi par l’authentification et les guards de membership.
   * @param id UUID de route issu de l’URL.
   * @returns Projection publique de la route.
   */
  @Get(':id')
  @ApiOperation({
    summary: 'Consulter une route organisationnelle',
    description:
      'Retourne une route uniquement si elle appartient à l’organisation ' +
      'active; une route d’une autre organisation est introuvable.',
  })
  @ApiParam({
    name: 'id',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID d’une route organisationnelle.',
    example: '86f4a16d-f7df-48ef-a3a1-a62903ebda21',
  })
  @ApiResponse({
    status: 200,
    description: 'Détail de la route.',
    type: IntegrationRouteResponse,
  })
  @ApiResponse({ status: 400, description: 'Identifiant UUID invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({ status: 403, description: 'Permission organisation requise.' })
  @ApiResponse({ status: 404, description: 'Route introuvable.' })
  findById(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<IntegrationRouteResponse> {
    return this.service.findOrganizationById(ctx, id);
  }

  /**
   * Crée une route tenant; le serveur fixe organisation et portée depuis le
   * contexte. L’intercepteur global d’idempotence protège l’écriture.
   *
   * @param ctx Contexte authentifié contenant l’organisation active.
   * @param dto Champs strictement validés, sans propriété ni portée fournies.
   * @returns Projection de la route organisationnelle créée.
   */
  @Post()
  @ApiOperation({
    summary: 'Créer une route pour l’organisation active',
    description:
      'Le serveur fixe `route_scope=organization` et l’organisation depuis ' +
      'le contexte authentifié; le client ne fournit ni l’un ni l’autre.',
  })
  @ApiBody({ type: CreateOrganizationIntegrationRouteRequest })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Clé requise par l’intercepteur global d’idempotence.',
  })
  @ApiResponse({
    status: 201,
    description: 'Route créée.',
    type: IntegrationRouteResponse,
  })
  @ApiResponse({ status: 400, description: 'Données de route invalides.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({ status: 403, description: 'Permission organisation requise.' })
  @ApiResponse({
    status: 409,
    description: 'Priorité déjà utilisée pour cette capacité.',
  })
  @ApiResponse({ status: 422, description: 'Référence de capacité invalide.' })
  create(
    @CurrentContext() ctx: RequestContext,
    @Body(new ZodValidationPipe(CreateOrganizationIntegrationRouteSchema))
    dto: CreateOrganizationIntegrationRouteDto,
  ): Promise<IntegrationRouteResponse> {
    return this.service.createOrganization(ctx, dto);
  }

  /**
   * Modifie une route tenant sans permettre de changement de propriétaire ou de portée.
   *
   * @param ctx Contexte authentifié contenant l’organisation active.
   * @param id UUID de route issu de l’URL.
   * @param dto Patch non vide strictement validé.
   * @returns Projection de la route modifiée.
   */
  @Patch(':id')
  @ApiOperation({
    summary: 'Modifier une route de l’organisation active',
    description:
      'Applique un patch partiel non vide, sans autoriser de changement de ' +
      'propriété ni de portée.',
  })
  @ApiParam({
    name: 'id',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID d’une route organisationnelle.',
    example: '86f4a16d-f7df-48ef-a3a1-a62903ebda21',
  })
  @ApiBody({ type: UpdateOrganizationIntegrationRouteRequest })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Clé requise par l’intercepteur global d’idempotence.',
  })
  @ApiResponse({
    status: 200,
    description: 'Route modifiée.',
    type: IntegrationRouteResponse,
  })
  @ApiResponse({ status: 400, description: 'Patch ou étape invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({ status: 403, description: 'Permission organisation requise.' })
  @ApiResponse({ status: 404, description: 'Route introuvable.' })
  @ApiResponse({ status: 409, description: 'Priorité déjà utilisée.' })
  @ApiResponse({ status: 422, description: 'Référence de capacité invalide.' })
  update(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateOrganizationIntegrationRouteSchema))
    dto: UpdateOrganizationIntegrationRouteDto,
  ): Promise<IntegrationRouteResponse> {
    return this.service.updateOrganization(ctx, id, dto);
  }

  /**
   * Supprime une route uniquement si elle appartient à l’organisation de session.
   *
   * @param ctx Contexte authentifié contenant l’organisation active.
   * @param id UUID de route issu de l’URL.
   * @returns Aucun contenu après une suppression réussie.
   */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Supprimer une route de l’organisation active',
    description:
      'Supprime uniquement une route appartenant à l’organisation liée à la ' +
      'session, sans contourner les références étrangères.',
  })
  @ApiParam({
    name: 'id',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID d’une route organisationnelle.',
    example: '86f4a16d-f7df-48ef-a3a1-a62903ebda21',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Clé requise par l’intercepteur global d’idempotence.',
  })
  @ApiResponse({ status: 204, description: 'Route supprimée.' })
  @ApiResponse({ status: 400, description: 'Identifiant UUID invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({ status: 403, description: 'Permission organisation requise.' })
  @ApiResponse({ status: 404, description: 'Route introuvable.' })
  @ApiResponse({
    status: 409,
    description: 'Une ressource référence cette route.',
  })
  async delete(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.service.deleteOrganization(ctx, id);
  }
}
