/**
 * Service applicatif de lecture des souscriptions d’intégration.
 *
 * La portée tenant est toujours extraite de `RequestContext.organizationId`.
 * Ce service ne propose aucune opération de création, de facturation,
 * d’activation ou d’annulation.
 */
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type {
  IntegrationSubscriptionResponse,
  ListOrganizationSubscriptionsQuery,
  ListIntegrationSubscriptionsResponse,
  ListPlatformSubscriptionsQuery,
  CreateIntegrationSubscriptionInput,
  UpdateIntegrationSubscriptionInput,
  StartSubscriptionCheckoutInput,
  SubscriptionCheckoutResponse,
} from './subscriptions.dto';
import {
  IntegrationSubscriptionsRepository,
  type IntegrationSubscriptionPage,
} from './subscriptions.repository';
import { IntegrationSubscriptionLifecycleUseCase } from './subscriptions-lifecycle.use-case';

/** Service des consultations organisationnelles et plateforme. */
@Injectable()
export class IntegrationSubscriptionsService {
  /**
   * @param repository Dépôt SQL limité aux projections de lecture autorisées.
   */
  constructor(
    private readonly repository: IntegrationSubscriptionsRepository,
    private readonly lifecycle: IntegrationSubscriptionLifecycleUseCase,
  ) {}

  /** Crée une demande à partir du plan sélectionné côté serveur. */
  async createOrganization(
    ctx: RequestContext,
    input: CreateIntegrationSubscriptionInput,
  ): Promise<IntegrationSubscriptionResponse> {
    const id = await this.lifecycle.create(ctx, input);
    return this.findOrganizationById(ctx, id);
  }

  /** Modifie le plan avant qu’une charge de paiement soit ouverte. */
  async updateOrganization(
    ctx: RequestContext,
    id: string,
    input: UpdateIntegrationSubscriptionInput,
  ): Promise<IntegrationSubscriptionResponse> {
    await this.findOrganizationById(ctx, id);
    if (!(await this.lifecycle.update(ctx, id, input))) {
      throw new ConflictException(
        'Cette souscription ne peut plus être modifiée.',
      );
    }
    return this.findOrganizationById(ctx, id);
  }

  /** Annule une souscription de l’organisation active. */
  async cancelOrganization(
    ctx: RequestContext,
    id: string,
  ): Promise<IntegrationSubscriptionResponse> {
    await this.findOrganizationById(ctx, id);
    if (!(await this.lifecycle.cancel(ctx, id))) {
      throw new ConflictException(
        'Cette souscription ne peut pas être annulée.',
      );
    }
    return this.findOrganizationById(ctx, id);
  }

  /** Démarre le paiement et retourne l’état courant plus l’URL hébergée. */
  async startCheckoutOrganization(
    ctx: RequestContext,
    id: string,
    input: StartSubscriptionCheckoutInput,
    idempotencyKey: string,
  ): Promise<SubscriptionCheckoutResponse> {
    const checkout = await this.lifecycle.startCheckout(
      ctx,
      id,
      input,
      idempotencyKey,
    );
    return {
      subscription: await this.findOrganizationById(ctx, id),
      chargeId: checkout.chargeId,
      checkoutUrl: checkout.checkoutUrl,
    };
  }

  /**
   * Liste les souscriptions de l’organisation active.
   *
   * @param ctx Contexte enrichi par l’authentification et les guards tenant.
   * @param query Filtres sans organisation et paramètres de pagination.
   * @returns Page des souscriptions de l’organisation active.
   * @throws ForbiddenException si le contexte ne contient aucune organisation.
   */
  async listOrganization(
    ctx: RequestContext,
    query: ListOrganizationSubscriptionsQuery,
  ): Promise<ListIntegrationSubscriptionsResponse> {
    const page = await this.repository.listOrganization(
      ctx,
      requireOrganizationId(ctx),
      query,
    );
    return toResponsePage(page);
  }

  /**
   * Consulte une souscription appartenant à l’organisation active.
   *
   * @param ctx Contexte enrichi par l’authentification et les guards tenant.
   * @param id UUID de la souscription issue de la route.
   * @returns Projection publique de la souscription.
   * @throws ForbiddenException si le contexte organisationnel est absent.
   * @throws NotFoundException si la souscription est absente ou appartient à un autre tenant.
   */
  async findOrganizationById(
    ctx: RequestContext,
    id: string,
  ): Promise<IntegrationSubscriptionResponse> {
    const row = await this.repository.findOrganizationById(
      ctx,
      requireOrganizationId(ctx),
      id,
    );
    if (!row) {
      throw new NotFoundException('Souscription d’intégration introuvable.');
    }
    return row;
  }

  /**
   * Liste les souscriptions visibles par la plateforme, avec filtre tenant facultatif.
   *
   * @param ctx Contexte authentifié de l’administrateur plateforme.
   * @param query Filtres plateforme et paramètres de pagination.
   * @returns Page des souscriptions visibles par la plateforme.
   */
  async listPlatform(
    ctx: RequestContext,
    query: ListPlatformSubscriptionsQuery,
  ): Promise<ListIntegrationSubscriptionsResponse> {
    return toResponsePage(await this.repository.listPlatform(ctx, query));
  }

  /**
   * Consulte une souscription par UUID dans la portée plateforme autorisée par la RLS.
   *
   * @param ctx Contexte authentifié de l’administrateur plateforme.
   * @param id UUID de la souscription issue de la route.
   * @returns Projection publique de la souscription.
   * @throws NotFoundException si la souscription est absente ou non visible.
   */
  async findPlatformById(
    ctx: RequestContext,
    id: string,
  ): Promise<IntegrationSubscriptionResponse> {
    const row = await this.repository.findPlatformById(ctx, id);
    if (!row) {
      throw new NotFoundException('Souscription d’intégration introuvable.');
    }
    return row;
  }
}

/**
 * Exige l’organisation active définie par les guards d’authentification.
 *
 * @param ctx Contexte de requête fourni par les guards.
 * @returns UUID de l’organisation active.
 * @throws ForbiddenException si aucun contexte organisationnel n’est établi.
 */
function requireOrganizationId(ctx: RequestContext): string {
  if (!ctx.organizationId) {
    throw new ForbiddenException(
      'Un contexte d’organisation actif est requis.',
    );
  }
  return ctx.organizationId;
}

/**
 * Convertit la page du dépôt dans l’enveloppe HTTP partagée.
 *
 * @param page Résultat keyset produit par le dépôt.
 * @returns Page `{ items, nextCursor }` conforme au contrat OpenAPI.
 */
function toResponsePage(
  page: IntegrationSubscriptionPage,
): ListIntegrationSubscriptionsResponse {
  return { items: page.rows, nextCursor: page.nextCursor };
}
