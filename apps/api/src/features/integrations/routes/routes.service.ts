/**
 * Service applicatif des routes plateforme, pays et organisationnelles.
 *
 * Cette couche lie la propriété tenant à `RequestContext.organizationId`,
 * applique les invariants de portée définis dans les migrations 0015/0023 et
 * délègue tous les accès SQL au dépôt RLS.
 */
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type {
  CreateOrganizationIntegrationRouteDto,
  CreatePlatformIntegrationRouteDto,
  ListOrganizationIntegrationRoutesQuery,
  ListPlatformIntegrationRoutesQuery,
  UpdateOrganizationIntegrationRouteDto,
  UpdatePlatformIntegrationRouteDto,
} from './routes.dto';
import {
  IntegrationRoutesRepository,
  type IntegrationRoutePage,
  type IntegrationRouteRow,
} from './routes.repository';

/** Service applicatif de la ressource de routage à portées distinctes. */
@Injectable()
export class IntegrationRoutesService {
  /**
   * @param repo Dépôt SQL dont les méthodes limitent explicitement chaque portée.
   */
  constructor(private readonly repo: IntegrationRoutesRepository) {}

  /**
   * Liste les routes plateforme et pays, sans inclure les routes tenant.
   *
   * @param ctx Contexte authentifié de l’administrateur plateforme.
   * @param query Filtres validés et paramètres de pagination.
   * @returns Enveloppe paginée `{ items, nextCursor }`.
   */
  async listPlatform(
    ctx: RequestContext,
    query: ListPlatformIntegrationRoutesQuery,
  ): Promise<{ items: IntegrationRouteRow[]; nextCursor: string | null }> {
    return toResponsePage(await this.repo.listPlatform(ctx, query));
  }

  /**
   * Charge une route plateforme/pays ou renvoie un 404 non révélateur.
   *
   * @param ctx Contexte authentifié de l’administrateur plateforme.
   * @param id UUID de route issu du chemin HTTP.
   * @returns Projection publique de la route.
   * @throws NotFoundException si la route est absente ou organisationnelle.
   */
  async findPlatformById(
    ctx: RequestContext,
    id: string,
  ): Promise<IntegrationRouteRow> {
    const row = await this.repo.findPlatformById(ctx, id);
    if (!row) throw new NotFoundException('Route d’intégration introuvable.');
    return row;
  }

  /**
   * Crée une route plateforme/pays après validation de la cohérence de portée.
   *
   * @param ctx Contexte authentifié de l’administrateur plateforme.
   * @param dto Définition de route validée.
   * @returns Projection de la route persistée.
   */
  createPlatform(
    ctx: RequestContext,
    dto: CreatePlatformIntegrationRouteDto,
  ): Promise<IntegrationRouteRow> {
    assertStepConfiguration(dto);
    assertScopeConfiguration(dto.routeScope, dto.countryCode ?? null);
    return this.repo.createPlatform(ctx, dto);
  }

  /**
   * Modifie une route plateforme/pays sans autoriser de changement vers une
   * portée organisationnelle ni d’incohérence de code pays.
   *
   * @param ctx Contexte authentifié de l’administrateur plateforme.
   * @param id UUID de route issu du chemin HTTP.
   * @param dto Patch partiel validé.
   * @returns Projection de la route modifiée.
   * @throws NotFoundException si la route est absente ou organisationnelle.
   * @throws BadRequestException si la portée résultante est incohérente.
   */
  async updatePlatform(
    ctx: RequestContext,
    id: string,
    dto: UpdatePlatformIntegrationRouteDto,
  ): Promise<IntegrationRouteRow> {
    const existing = await this.findPlatformById(ctx, id);
    const route = { ...existing, ...dto };
    assertStepConfiguration(route);
    assertScopeConfiguration(route.routeScope, route.countryCode);
    const row = await this.repo.updatePlatform(ctx, id, dto);
    if (!row) throw new NotFoundException('Route d’intégration introuvable.');
    return row;
  }

  /**
   * Supprime une route plateforme/pays sans contourner les clés étrangères.
   *
   * @param ctx Contexte authentifié de l’administrateur plateforme.
   * @param id UUID de route issu du chemin HTTP.
   * @returns Promise résolue après suppression.
   * @throws NotFoundException si la route est absente ou organisationnelle.
   */
  async deletePlatform(ctx: RequestContext, id: string): Promise<void> {
    if (!(await this.repo.deletePlatform(ctx, id))) {
      throw new NotFoundException('Route d’intégration introuvable.');
    }
  }

  /**
   * Liste uniquement les routes de l’organisation active. La propriété
   * provient toujours du contexte authentifié, jamais des données client.
   *
   * @param ctx Contexte authentifié de l’organisation active.
   * @param query Filtres validés et paramètres de pagination.
   * @returns Enveloppe paginée `{ items, nextCursor }`.
   * @throws ForbiddenException si aucun contexte organisationnel n’est établi.
   */
  async listOrganization(
    ctx: RequestContext,
    query: ListOrganizationIntegrationRoutesQuery,
  ): Promise<{ items: IntegrationRouteRow[]; nextCursor: string | null }> {
    return toResponsePage(
      await this.repo.listOrganization(ctx, requireOrganizationId(ctx), query),
    );
  }

  /**
   * Charge une route uniquement si elle appartient à l’organisation active.
   *
   * @param ctx Contexte authentifié de l’organisation active.
   * @param id UUID de route issu du chemin HTTP.
   * @returns Projection publique de la route.
   * @throws ForbiddenException si le contexte organisationnel manque.
   * @throws NotFoundException si la route est absente ou appartient à un autre tenant.
   */
  async findOrganizationById(
    ctx: RequestContext,
    id: string,
  ): Promise<IntegrationRouteRow> {
    const row = await this.repo.findOrganizationById(
      ctx,
      requireOrganizationId(ctx),
      id,
    );
    if (!row) throw new NotFoundException('Route d’intégration introuvable.');
    return row;
  }

  /**
   * Crée une route organisationnelle en assignant propriété et portée côté
   * serveur; aucun champ client d’identité/portée n’atteint cette méthode.
   *
   * @param ctx Contexte authentifié de l’organisation active.
   * @param dto Champs strictement validés de la route.
   * @returns Projection de la route persistée.
   * @throws ForbiddenException si le contexte organisationnel manque.
   */
  createOrganization(
    ctx: RequestContext,
    dto: CreateOrganizationIntegrationRouteDto,
  ): Promise<IntegrationRouteRow> {
    assertStepConfiguration(dto);
    return this.repo.createOrganization(ctx, requireOrganizationId(ctx), dto);
  }

  /**
   * Modifie une route de l’organisation active en conservant sa portée.
   *
   * @param ctx Contexte authentifié de l’organisation active.
   * @param id UUID de route issu du chemin HTTP.
   * @param dto Patch partiel strictement validé.
   * @returns Projection de la route modifiée.
   * @throws ForbiddenException si le contexte organisationnel manque.
   * @throws NotFoundException si la route est absente ou étrangère au tenant.
   * @throws BadRequestException si l’étape résultante est incohérente.
   */
  async updateOrganization(
    ctx: RequestContext,
    id: string,
    dto: UpdateOrganizationIntegrationRouteDto,
  ): Promise<IntegrationRouteRow> {
    const organizationId = requireOrganizationId(ctx);
    const existing = await this.findOrganizationById(ctx, id);
    assertStepConfiguration({ ...existing, ...dto });
    const row = await this.repo.updateOrganization(
      ctx,
      organizationId,
      id,
      dto,
    );
    if (!row) throw new NotFoundException('Route d’intégration introuvable.');
    return row;
  }

  /**
   * Supprime une route uniquement dans la portée de l’organisation active.
   *
   * @param ctx Contexte authentifié de l’organisation active.
   * @param id UUID de route issu du chemin HTTP.
   * @returns Promise résolue après suppression.
   * @throws ForbiddenException si le contexte organisationnel manque.
   * @throws NotFoundException si la route est absente ou étrangère au tenant.
   */
  async deleteOrganization(ctx: RequestContext, id: string): Promise<void> {
    const organizationId = requireOrganizationId(ctx);
    if (!(await this.repo.deleteOrganization(ctx, organizationId, id))) {
      throw new NotFoundException('Route d’intégration introuvable.');
    }
  }
}

/**
 * Convertit la page du dépôt en enveloppe publique stable.
 *
 * @param page Lignes internes et curseur de continuation.
 * @returns Réponse publique `{ items, nextCursor }`.
 */
function toResponsePage(page: IntegrationRoutePage): {
  items: IntegrationRouteRow[];
  nextCursor: string | null;
} {
  return { items: page.rows, nextCursor: page.nextCursor };
}

/**
 * Exige l’organisation issue de la session authentifiée et validée par
 * `OrganizationGuard`; cette fonction ne lit jamais la charge client.
 *
 * @param ctx Contexte de requête authentifié.
 * @returns UUID de l’organisation active.
 * @throws ForbiddenException si les guards n’ont pas établi la portée tenant.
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
 * Vérifie la contrainte XOR de la base : exactement un des champs
 * `capabilityId` et `fallbackKind` doit être non nul.
 *
 * @param route Données de création ou état courant fusionné avec le patch.
 * @throws BadRequestException si les deux champs ou aucun ne sont définis.
 */
function assertStepConfiguration(route: {
  capabilityId?: string | null;
  fallbackKind?: 'manual' | 'queue' | null;
}): void {
  const hasCapability = route.capabilityId != null;
  const hasFallback = route.fallbackKind != null;
  if (hasCapability !== hasFallback) return;
  throw new BadRequestException({
    type: 'https://guc.cm/errors/integration-route-step-invalid',
    title: 'Étape de route invalide',
    status: 400,
    detail:
      'Une route doit cibler une capacité ou définir un mécanisme de repli, mais pas les deux.',
    code: 'integrations.route_step_invalid',
  });
}

/**
 * Vérifie la cohérence entre la portée plateforme et le code pays avant SQL.
 *
 * @param routeScope Portée persistée de la route.
 * @param countryCode Pays sélectionné, le cas échéant.
 * @throws BadRequestException si la portée et le pays sont incompatibles.
 */
function assertScopeConfiguration(
  routeScope: IntegrationRouteRow['routeScope'] | 'platform' | 'country',
  countryCode: string | null,
): void {
  const valid =
    (routeScope === 'platform' && countryCode === null) ||
    (routeScope === 'country' && countryCode !== null);
  if (valid) return;
  throw new BadRequestException({
    type: 'https://guc.cm/errors/integration-route-scope-invalid',
    title: 'Portée de route invalide',
    status: 400,
    detail:
      'Une route globale ne peut pas avoir de pays et une route pays doit en sélectionner un.',
    code: 'integrations.route_scope_invalid',
  });
}
