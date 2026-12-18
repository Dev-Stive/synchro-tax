/**
 * Contrôleur HTTP des consultations de souscriptions par organisation.
 *
 * Les guards authentifient le membre et valident son accès au tenant; le
 * contrôleur ne reçoit aucun `organizationId` provenant de l’URL, de la
 * query string ou du corps.
 */
import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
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
import { SessionGuard } from '../../../common/guards/session.guard';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import { INTEGRATIONS_PERMISSIONS } from '../integrations.permissions';
import {
  CreateIntegrationSubscriptionDto,
  CreateIntegrationSubscriptionSchema,
  IntegrationSubscriptionResponse,
  ListIntegrationSubscriptionsResponse,
  ListOrganizationSubscriptionsQueryDto,
  ListOrganizationSubscriptionsQuerySchema,
  StartSubscriptionCheckoutDto,
  StartSubscriptionCheckoutSchema,
  SubscriptionCheckoutResponse,
  UpdateIntegrationSubscriptionDto,
  UpdateIntegrationSubscriptionSchema,
  type ListOrganizationSubscriptionsQuery,
  type CreateIntegrationSubscriptionInput,
  type StartSubscriptionCheckoutInput,
  type UpdateIntegrationSubscriptionInput,
} from './subscriptions.dto';
import { IntegrationSubscriptionsService } from './subscriptions.service';

/** Routes organisationnelles de consultation des souscriptions d’intégration. */
@ApiTags('integrations/organization/subscriptions')
@ApiCookieAuth('sessionCookie')
@Controller('integrations/organization/subscriptions')
@UseGuards(SessionGuard, OrganizationGuard, PermissionsGuard)
@RequirePermission(INTEGRATIONS_PERMISSIONS.ORGANIZATION_MANAGE)
export class SubscriptionsController {
  /**
   * @param service Service applicatif de lecture à portée tenant.
   */
  constructor(private readonly service: IntegrationSubscriptionsService) {}

  /**
   * Liste les souscriptions de l’organisation active.
   *
   * @param ctx Contexte authentifié enrichi par les guards tenant.
   * @param query Filtres et paramètres de pagination validés.
   * @returns Page des souscriptions de l’organisation active.
   */
  @Get()
  @ApiOperation({
    summary: 'Lister les souscriptions de l’organisation active',
    description:
      'Retourne les souscriptions associées à l’organisation définie par la session. ' +
      'Aucun identifiant d’organisation n’est accepté par cette route.',
  })
  @ApiQuery({
    type: ListOrganizationSubscriptionsQueryDto,
    description: 'Filtres facultatifs et pagination keyset.',
  })
  @ApiResponse({
    status: 200,
    description: 'Page des souscriptions de l’organisation.',
    type: ListIntegrationSubscriptionsResponse,
  })
  @ApiResponse({ status: 400, description: 'Filtre ou curseur invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description:
      'Appartenance active et permission intégrations.manage requises.',
  })
  list(
    @CurrentContext() ctx: RequestContext,
    @Query(new ZodValidationPipe(ListOrganizationSubscriptionsQuerySchema))
    query: ListOrganizationSubscriptionsQuery,
  ): Promise<ListIntegrationSubscriptionsResponse> {
    return this.service.listOrganization(ctx, query);
  }

  /**
   * Retourne le détail d’une souscription seulement si elle appartient au tenant actif.
   *
   * @param ctx Contexte authentifié enrichi par les guards tenant.
   * @param id UUID de souscription extrait du chemin.
   * @returns Projection publique de la souscription.
   */
  @Get(':id')
  @ApiOperation({
    summary: 'Consulter une souscription de l’organisation active',
    description:
      'Une souscription appartenant à un autre tenant est traitée comme introuvable.',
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
    description: 'Détail de la souscription.',
    type: IntegrationSubscriptionResponse,
  })
  @ApiResponse({ status: 400, description: 'Identifiant UUID invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({ status: 403, description: 'Permission organisation requise.' })
  @ApiResponse({
    status: 404,
    description: 'Souscription absente ou non visible par cette organisation.',
  })
  findById(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<IntegrationSubscriptionResponse> {
    return this.service.findOrganizationById(ctx, id);
  }

  /**
   * Crée une demande de souscription à un plan actif, sans tarif client.
   *
   * @param ctx Contexte authentifié enrichi par les guards tenant.
   * @param input Plan sélectionné et validé par Zod.
   * @returns Souscription créée dans l’organisation active.
   */
  @Post()
  @ApiOperation({
    summary: 'Souscrire à un plan d’intégration',
    description:
      'Crée une demande en attente; le fournisseur, le tarif et la devise sont résolus côté serveur.',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Clé idempotente obligatoire pour toute mutation.',
    example: 'subscription-create-2026-001',
  })
  @ApiBody({ type: CreateIntegrationSubscriptionDto })
  @ApiResponse({
    status: 201,
    description: 'Demande de souscription créée.',
    type: IntegrationSubscriptionResponse,
  })
  @ApiResponse({ status: 400, description: 'Plan invalide ou clé absente.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({ status: 403, description: 'Permission organisation requise.' })
  @ApiResponse({ status: 404, description: 'Plan actif introuvable.' })
  @ApiResponse({ status: 409, description: 'Une souscription existe déjà.' })
  create(
    @CurrentContext() ctx: RequestContext,
    @Body(new ZodValidationPipe(CreateIntegrationSubscriptionSchema))
    input: CreateIntegrationSubscriptionInput,
  ): Promise<IntegrationSubscriptionResponse> {
    return this.service.createOrganization(ctx, input);
  }

  /**
   * Change le plan d’une souscription pending sans charge antérieure.
   *
   * @param ctx Contexte authentifié enrichi par les guards tenant.
   * @param id UUID de souscription extrait du chemin.
   * @param input Nouveau plan validé par Zod.
   * @returns Projection courante après modification.
   */
  @Patch(':id')
  @ApiOperation({
    summary: 'Modifier le plan d’une souscription en attente',
    description:
      'Le changement est refusé après le début du premier checkout; le nouveau plan doit appartenir au même fournisseur.',
  })
  @ApiParam({
    name: 'id',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID de la souscription.',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Clé idempotente obligatoire pour toute mutation.',
  })
  @ApiBody({ type: UpdateIntegrationSubscriptionDto })
  @ApiResponse({
    status: 200,
    description: 'Souscription après changement de plan.',
    type: IntegrationSubscriptionResponse,
  })
  @ApiResponse({ status: 400, description: 'Identifiant ou corps invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({ status: 403, description: 'Permission organisation requise.' })
  @ApiResponse({
    status: 404,
    description: 'Souscription ou plan introuvable.',
  })
  @ApiResponse({
    status: 409,
    description: 'Souscription non modifiable ou paiement déjà commencé.',
  })
  update(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateIntegrationSubscriptionSchema))
    input: UpdateIntegrationSubscriptionInput,
  ): Promise<IntegrationSubscriptionResponse> {
    return this.service.updateOrganization(ctx, id, input);
  }

  /**
   * Annule immédiatement la souscription de l’organisation active.
   *
   * @param ctx Contexte authentifié enrichi par les guards tenant.
   * @param id UUID de souscription extrait du chemin.
   * @returns Projection terminale après annulation.
   */
  @Delete(':id')
  @ApiOperation({
    summary: 'Annuler une souscription',
    description:
      'Annule la souscription et neutralise les charges encore ouvertes; un paiement confirmé tardivement n’active pas l’accès.',
  })
  @ApiParam({
    name: 'id',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID de la souscription.',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Clé idempotente obligatoire pour toute mutation.',
  })
  @ApiResponse({
    status: 200,
    description: 'Souscription annulée.',
    type: IntegrationSubscriptionResponse,
  })
  @ApiResponse({ status: 400, description: 'Identifiant invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({ status: 403, description: 'Permission organisation requise.' })
  @ApiResponse({ status: 404, description: 'Souscription introuvable.' })
  @ApiResponse({ status: 409, description: 'Souscription déjà terminale.' })
  cancel(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<IntegrationSubscriptionResponse> {
    return this.service.cancelOrganization(ctx, id);
  }

  /**
   * Réserve une charge puis retourne l’URL hébergée de NotchPay.
   *
   * @param ctx Contexte authentifié enrichi par les guards tenant.
   * @param id UUID de la souscription pending.
   * @param idempotencyKey Clé du header requise par l’intercepteur global.
   * @param input Canal et coordonnées facultatives du payeur.
   * @returns Projection tenant et URL HTTPS ou `null` pour un plan gratuit.
   */
  @Post(':id/checkout')
  @ApiOperation({
    summary: 'Démarrer le paiement d’une souscription',
    description:
      'Crée une charge au tarif figé côté serveur; la souscription reste pending jusqu’à la vérification d’un webhook signé et du statut distant.',
  })
  @ApiParam({
    name: 'id',
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID de la souscription à régler.',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Clé stable obligatoire pour éviter les doubles charges.',
    example: 'subscription-checkout-2026-001',
  })
  @ApiBody({ type: StartSubscriptionCheckoutDto })
  @ApiResponse({
    status: 201,
    description: 'URL de paiement créée ou plan gratuit sans charge.',
    type: SubscriptionCheckoutResponse,
  })
  @ApiResponse({ status: 400, description: 'Coordonnée ou clé invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({ status: 403, description: 'Permission organisation requise.' })
  @ApiResponse({ status: 404, description: 'Souscription introuvable.' })
  @ApiResponse({
    status: 409,
    description: 'Souscription ou charge non modifiable.',
  })
  @ApiResponse({ status: 502, description: 'Réponse de paiement invalide.' })
  @ApiResponse({ status: 503, description: 'Accès de paiement indisponible.' })
  startCheckout(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body(new ZodValidationPipe(StartSubscriptionCheckoutSchema))
    input: StartSubscriptionCheckoutInput,
  ): Promise<SubscriptionCheckoutResponse> {
    return this.service.startCheckoutOrganization(
      ctx,
      id,
      input,
      idempotencyKey ?? '',
    );
  }
}
