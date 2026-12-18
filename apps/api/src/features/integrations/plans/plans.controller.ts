/**
 * API HTTP d’administration plateforme des plans d’intégration.
 *
 * L’index transversal est filtrable par fournisseur; chaque lecture et
 * écriture imbriquée conserve ses identifiants parents dans le chemin.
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
  CreatePlanRequest,
  CreatePlanSchema,
  ListPlansQueryDto,
  ListPlansQuerySchema,
  ListPlansResponse,
  PlanResponse,
  UpdatePlanRequest,
  UpdatePlanSchema,
  type CreatePlanDto,
  type ListPlansQuery,
  type UpdatePlanDto,
} from './plans.dto';
import { PlansService } from './plans.service';

/** Endpoints plateforme d’administration des catalogues de plans fournisseur. */
@ApiTags('integrations/plans')
@ApiCookieAuth('sessionCookie')
@Controller('integrations')
@UseGuards(PlatformRoleGuard)
@RequirePermission(INTEGRATIONS_PERMISSIONS.PLATFORM_MANAGE)
export class PlansController {
  /**
   * @param service Service applicatif chargé des lectures et mutations de plans.
   */
  constructor(private readonly service: PlansService) {}

  /**
   * Retourne une page transversale, éventuellement filtrée par `providerId`.
   *
   * @param ctx Contexte authentifié fourni par les guards.
   * @param query Filtre fournisseur et paramètres de pagination validés.
   * @returns Page de projections publiques des plans.
   */
  @Get('plans')
  @ApiOperation({
    summary: 'Lister les plans d’intégration',
    description:
      'Retourne les plans actifs et inactifs visibles par la plateforme, ' +
      'avec filtre facultatif par fournisseur et pagination keyset.',
  })
  @ApiQuery({
    type: ListPlansQueryDto,
    description: 'Filtre fournisseur et paramètres de pagination.',
  })
  @ApiResponse({
    status: 200,
    description: 'Page des plans.',
    type: ListPlansResponse,
  })
  @ApiResponse({ status: 400, description: 'Filtre ou curseur invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme ou permission d’administration requis.',
  })
  list(
    @CurrentContext() ctx: RequestContext,
    @Query(new ZodValidationPipe(ListPlansQuerySchema))
    query: ListPlansQuery,
  ): Promise<ListPlansResponse> {
    return this.service.list(ctx, query);
  }

  /**
   * Retourne la liste paginée des plans appartenant au fournisseur.
   *
   * @param ctx Contexte authentifié fourni par les guards.
   * @param providerId UUID du fournisseur parent.
   * @param query Paramètres de pagination validés.
   * @returns Page limitée au fournisseur demandé.
   */
  @Get('providers/:providerId/plans')
  @ApiOperation({
    summary: 'Lister les plans d’un fournisseur',
    description:
      'Retourne les plans du fournisseur indiqué, avec pagination keyset; ' +
      'le filtre du chemin prévaut sur tout autre filtre.',
  })
  @ApiParam({
    name: 'providerId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID du fournisseur parent.',
  })
  @ApiQuery({
    type: ListPlansQueryDto,
    description: 'Paramètres de pagination.',
  })
  @ApiResponse({
    status: 200,
    description: 'Page des plans du fournisseur.',
    type: ListPlansResponse,
  })
  @ApiResponse({ status: 400, description: 'Identifiant ou curseur invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme ou permission d’administration requis.',
  })
  @ApiResponse({ status: 404, description: 'Fournisseur introuvable.' })
  listForProvider(
    @CurrentContext() ctx: RequestContext,
    @Param('providerId', ParseUUIDPipe) providerId: string,
    @Query(new ZodValidationPipe(ListPlansQuerySchema))
    query: ListPlansQuery,
  ): Promise<ListPlansResponse> {
    return this.service.listForProvider(ctx, providerId, query);
  }

  /**
   * Lit un plan uniquement s’il appartient au fournisseur indiqué dans l’URL.
   *
   * @param ctx Contexte authentifié fourni par les guards.
   * @param providerId UUID du fournisseur parent.
   * @param planId UUID du plan.
   * @returns Projection publique du plan.
   */
  @Get('providers/:providerId/plans/:planId')
  @ApiOperation({
    summary: 'Consulter un plan de fournisseur',
    description:
      'Retourne le détail d’un plan uniquement s’il appartient au fournisseur ' +
      'du chemin; les plans inactifs sont accessibles aux administrateurs.',
  })
  @ApiParam({
    name: 'providerId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID du fournisseur parent.',
  })
  @ApiParam({
    name: 'planId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID du plan enfant.',
  })
  @ApiResponse({
    status: 200,
    description: 'Détail du plan.',
    type: PlanResponse,
  })
  @ApiResponse({ status: 400, description: 'Identifiant UUID invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme ou permission d’administration requis.',
  })
  @ApiResponse({ status: 404, description: 'Plan ou fournisseur introuvable.' })
  findForProvider(
    @CurrentContext() ctx: RequestContext,
    @Param('providerId', ParseUUIDPipe) providerId: string,
    @Param('planId', ParseUUIDPipe) planId: string,
  ): Promise<PlanResponse> {
    return this.service.findForProvider(ctx, providerId, planId);
  }

  /**
   * Crée un plan rattaché au fournisseur indiqué dans le chemin.
   *
   * L’intercepteur global d’idempotence exige l’en-tête documenté
   * `Idempotency-Key` avant d’autoriser cette mutation.
   *
   * @param ctx Contexte authentifié fourni par les guards.
   * @param providerId UUID du fournisseur parent.
   * @param body Corps de création validé.
   * @returns Projection du plan nouvellement enregistré.
   */
  @Post('providers/:providerId/plans')
  @ApiOperation({
    summary: 'Créer un plan de fournisseur',
    description:
      'Ajoute un plan au catalogue du fournisseur. Les codes sont uniques ' +
      'dans ce fournisseur et la devise doit exister dans le référentiel.',
  })
  @ApiParam({
    name: 'providerId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID du fournisseur parent.',
  })
  @ApiBody({
    type: CreatePlanRequest,
    description: 'Données tarifaires et capacités incluses.',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Clé requise par l’intercepteur global pour les mutations.',
    example: 'create-dgi-standard-monthly-plan',
  })
  @ApiResponse({
    status: 201,
    description: 'Plan créé.',
    type: PlanResponse,
  })
  @ApiResponse({ status: 400, description: 'Données ou devise invalides.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme ou permission d’administration requis.',
  })
  @ApiResponse({ status: 404, description: 'Fournisseur introuvable.' })
  @ApiResponse({ status: 409, description: 'Code de plan déjà utilisé.' })
  create(
    @CurrentContext() ctx: RequestContext,
    @Param('providerId', ParseUUIDPipe) providerId: string,
    @Body(new ZodValidationPipe(CreatePlanSchema))
    body: CreatePlanDto,
  ): Promise<PlanResponse> {
    return this.service.create(ctx, providerId, body);
  }

  /**
   * Applique une mise à jour partielle non vide à un plan du fournisseur.
   *
   * @param ctx Contexte authentifié fourni par les guards.
   * @param providerId UUID du fournisseur parent.
   * @param planId UUID du plan à modifier.
   * @param body Champs modifiables validés.
   * @returns Projection du plan modifié.
   */
  @Patch('providers/:providerId/plans/:planId')
  @ApiOperation({
    summary: 'Modifier un plan de fournisseur',
    description:
      'Applique un patch partiel non vide; le fournisseur parent, l’identifiant ' +
      'et l’horodatage de création restent gérés par le serveur.',
  })
  @ApiParam({
    name: 'providerId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID du fournisseur parent.',
  })
  @ApiParam({
    name: 'planId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID du plan enfant.',
  })
  @ApiBody({
    type: UpdatePlanRequest,
    description: 'Un ou plusieurs champs modifiables du plan.',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Clé requise par l’intercepteur global pour les mutations.',
    example: 'update-dgi-standard-monthly-plan-2026-09',
  })
  @ApiResponse({
    status: 200,
    description: 'Plan mis à jour.',
    type: PlanResponse,
  })
  @ApiResponse({ status: 400, description: 'Patch ou devise invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme ou permission d’administration requis.',
  })
  @ApiResponse({ status: 404, description: 'Plan ou fournisseur introuvable.' })
  @ApiResponse({ status: 409, description: 'Code de plan déjà utilisé.' })
  update(
    @CurrentContext() ctx: RequestContext,
    @Param('providerId', ParseUUIDPipe) providerId: string,
    @Param('planId', ParseUUIDPipe) planId: string,
    @Body(new ZodValidationPipe(UpdatePlanSchema))
    body: UpdatePlanDto,
  ): Promise<PlanResponse> {
    return this.service.update(ctx, providerId, planId, body);
  }

  /**
   * Supprime un plan uniquement si aucune souscription ne le référence.
   *
   * @param ctx Contexte authentifié fourni par les guards.
   * @param providerId UUID du fournisseur parent.
   * @param planId UUID du plan à supprimer.
   * @returns Promesse résolue après suppression sans contenu.
   */
  @Delete('providers/:providerId/plans/:planId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Supprimer un plan inutilisé',
    description:
      'Supprime seulement la ligne du plan. Toute souscription qui la référence ' +
      'empêche l’opération et produit un conflit explicite sans supprimer d’enfant.',
  })
  @ApiParam({
    name: 'providerId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID du fournisseur parent.',
  })
  @ApiParam({
    name: 'planId',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID du plan enfant.',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Clé requise par l’intercepteur global pour les mutations.',
    example: 'delete-unused-dgi-standard-monthly-plan',
  })
  @ApiResponse({ status: 204, description: 'Plan supprimé.' })
  @ApiResponse({ status: 400, description: 'Identifiant UUID invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle plateforme ou permission d’administration requis.',
  })
  @ApiResponse({ status: 404, description: 'Plan ou fournisseur introuvable.' })
  @ApiResponse({
    status: 409,
    description: 'Une ou plusieurs souscriptions référencent encore ce plan.',
  })
  async delete(
    @CurrentContext() ctx: RequestContext,
    @Param('providerId', ParseUUIDPipe) providerId: string,
    @Param('planId', ParseUUIDPipe) planId: string,
  ): Promise<void> {
    await this.service.delete(ctx, providerId, planId);
  }
}
