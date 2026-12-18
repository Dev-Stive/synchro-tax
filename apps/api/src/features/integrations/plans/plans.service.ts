/**
 * Règles applicatives d’administration des plans d’intégration de la plateforme.
 *
 * Le service vérifie les références des fournisseurs et des devises avant
 * écriture, limite chaque lecture enfant à son fournisseur et traduit les
 * lignes absentes en réponse 404.
 */
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type { CreatePlanDto, ListPlansQuery, UpdatePlanDto } from './plans.dto';
import { PlansRepository, type PlanRow } from './plans.repository';

/** Service applicatif du catalogue de plans détenu par la plateforme. */
@Injectable()
export class PlansService {
  /**
   * @param repo Dépôt SQL des fournisseurs, devises et plans.
   */
  constructor(private readonly repo: PlansRepository) {}

  /**
   * Liste les plans de tous les fournisseurs, avec filtre UUID facultatif.
   *
   * @param ctx Contexte de requête authentifié.
   * @param query Filtres et paramètres de pagination validés.
   * @returns Enveloppe paginée standard de projections publiques.
   */
  async list(
    ctx: RequestContext,
    query: ListPlansQuery,
  ): Promise<{ items: PlanRow[]; nextCursor: string | null }> {
    const page = await this.repo.list(ctx, query);
    return { items: page.rows, nextCursor: page.nextCursor };
  }

  /**
   * Liste les plans d’un fournisseur après vérification de son existence.
   *
   * @param ctx Contexte de requête authentifié.
   * @param providerId UUID du fournisseur issu de la route.
   * @param query Paramètres de pagination validés.
   * @returns Page limitée au fournisseur demandé.
   * @throws NotFoundException si le fournisseur est absent.
   */
  async listForProvider(
    ctx: RequestContext,
    providerId: string,
    query: ListPlansQuery,
  ): Promise<{ items: PlanRow[]; nextCursor: string | null }> {
    await this.assertProviderExists(ctx, providerId);
    return this.list(ctx, { ...query, providerId });
  }

  /**
   * Lit un plan uniquement dans la portée du fournisseur de la route.
   *
   * @param ctx Contexte de requête authentifié.
   * @param providerId UUID du fournisseur issu de la route.
   * @param planId UUID du plan issu de la route.
   * @returns Projection publique du plan.
   * @throws NotFoundException si le plan est absent ou rattaché à un autre fournisseur.
   */
  async findForProvider(
    ctx: RequestContext,
    providerId: string,
    planId: string,
  ): Promise<PlanRow> {
    const row = await this.repo.findForProvider(ctx, providerId, planId);
    if (!row) throw new NotFoundException('Plan introuvable.');
    return row;
  }

  /**
   * Crée un plan rattaché à l’UUID du fournisseur présent dans la route.
   *
   * @param ctx Contexte de requête authentifié.
   * @param providerId UUID du fournisseur issu de la route.
   * @param dto Corps de création validé.
   * @returns Projection du plan enregistré.
   * @throws NotFoundException si le fournisseur n’existe pas.
   * @throws BadRequestException si la devise est absente du référentiel.
   */
  async create(
    ctx: RequestContext,
    providerId: string,
    dto: CreatePlanDto,
  ): Promise<PlanRow> {
    await this.assertProviderExists(ctx, providerId);
    await this.assertCurrencyExists(ctx, dto.priceCurrency);
    await this.assertCapabilitiesExist(ctx, dto.includedCapabilities);
    return this.repo.create(ctx, providerId, dto);
  }

  /**
   * Modifie un plan sans permettre le changement de son fournisseur parent.
   *
   * @param ctx Contexte de requête authentifié.
   * @param providerId UUID du fournisseur issu de la route.
   * @param planId UUID du plan issu de la route.
   * @param dto Patch non vide validé.
   * @returns Projection du plan modifié.
   * @throws NotFoundException si le plan n’existe pas sous ce fournisseur.
   * @throws BadRequestException si la devise demandée est inconnue.
   */
  async update(
    ctx: RequestContext,
    providerId: string,
    planId: string,
    dto: UpdatePlanDto,
  ): Promise<PlanRow> {
    await this.findForProvider(ctx, providerId, planId);
    if (dto.priceCurrency) {
      await this.assertCurrencyExists(ctx, dto.priceCurrency);
    }
    if (dto.includedCapabilities) {
      await this.assertCapabilitiesExist(ctx, dto.includedCapabilities);
    }
    const row = await this.repo.update(ctx, providerId, planId, dto);
    if (!row) throw new NotFoundException('Plan introuvable.');
    return row;
  }

  /**
   * Supprime un plan uniquement s’il appartient au fournisseur et n’a aucun dépendant.
   *
   * La clé étrangère des souscriptions reste l’autorité finale; le dépôt
   * traduit sa violation en conflit 409 sans détail SQL.
   *
   * @param ctx Contexte de requête authentifié.
   * @param providerId UUID du fournisseur issu de la route.
   * @param planId UUID du plan issu de la route.
   * @returns Promesse résolue après suppression.
   * @throws NotFoundException si le plan n’existe pas sous ce fournisseur.
   */
  async delete(
    ctx: RequestContext,
    providerId: string,
    planId: string,
  ): Promise<void> {
    await this.findForProvider(ctx, providerId, planId);
    if (!(await this.repo.delete(ctx, providerId, planId))) {
      throw new NotFoundException('Plan introuvable.');
    }
  }

  /** Vérifie l’existence du fournisseur avant toute écriture de plan. */
  private async assertProviderExists(
    ctx: RequestContext,
    providerId: string,
  ): Promise<void> {
    if (!(await this.repo.providerExists(ctx, providerId))) {
      throw new NotFoundException('Fournisseur introuvable.');
    }
  }

  /** Vérifie aussi que le code devise existe dans le référentiel de la base. */
  private async assertCurrencyExists(
    ctx: RequestContext,
    currencyCode: string,
  ): Promise<void> {
    if (await this.repo.currencyExists(ctx, currencyCode)) return;
    throw new BadRequestException({
      type: 'https://guc.cm/errors/integration-plan-currency-invalid',
      title: 'Devise inconnue',
      status: 400,
      detail: 'Le code devise ne correspond pas à une devise du référentiel.',
      code: 'integrations.plan_currency_invalid',
    });
  }

  /** Vérifie que les capacités incluses appartiennent au catalogue partagé. */
  private async assertCapabilitiesExist(
    ctx: RequestContext,
    codes: readonly string[],
  ): Promise<void> {
    if (await this.repo.capabilityCodesExist(ctx, codes)) return;
    throw new BadRequestException({
      type: 'https://guc.cm/errors/integration-plan-capability-invalid',
      title: 'Capacité inconnue',
      status: 400,
      detail:
        'Un ou plusieurs codes de capacité ne correspondent pas au référentiel.',
      code: 'integrations.plan_capability_invalid',
    });
  }
}
