/**
 * Règles d'application de l'administration plateforme des capacités.
 *
 * Le service vérifie les relations, valide les invariants d'environnement,
 * protège les suppressions actives et délègue tout accès SQL au dépôt. Les
 * règles critiques sont également imposées par les contraintes et triggers
 * PostgreSQL afin de couvrir les écritures concurrentes ou hors API.
 */
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type {
  CapabilityResponse,
  CreateCapabilityDto,
  ListCapabilitiesQuery,
  ListCapabilitiesResponse,
  UpdateCapabilityDto,
} from './capabilities.dto';
import {
  CapabilitiesRepository,
  type CapabilityConnection,
  type CapabilityRecord,
} from './capabilities.repository';

/**
 * Service d'application des capacités attachées aux connexions.
 *
 * Aucun état de vérification système n'est modifiable par l'API
 * d'administration; `lastVerifiedAt` est uniquement projeté en lecture.
 */
@Injectable()
export class CapabilitiesService {
  /**
   * Connecte le service métier au dépôt de la ressource.
   *
   * @param repo Dépôt SQL des capacités et des références nécessaires.
   */
  constructor(private readonly repo: CapabilitiesRepository) {}

  /**
   * Recherche une capacité par UUID depuis l'index transverse plateforme.
   *
   * @param ctx Contexte authentifié transmis au dépôt.
   * @param id UUID de la capacité.
   * @returns Projection publique complète.
   * @throws NotFoundException lorsque l'identifiant n'existe pas.
   */
  async findById(ctx: RequestContext, id: string): Promise<CapabilityResponse> {
    const record = await this.repo.findById(ctx, id);
    if (!record) throw new NotFoundException('Capacité introuvable.');
    return toCapabilityResponse(record);
  }

  /**
   * Liste transversalement les capacités selon les filtres transmis.
   *
   * @param ctx Contexte authentifié transmis au dépôt.
   * @param query Filtres Zod validés et page demandée.
   * @returns Page de capacités et curseur de continuation éventuel.
   */
  async list(
    ctx: RequestContext,
    query: ListCapabilitiesQuery,
  ): Promise<ListCapabilitiesResponse> {
    await this.assertListParentsExist(ctx, query);
    const page = await this.repo.list(ctx, query);
    return {
      items: page.rows.map(toCapabilityResponse),
      nextCursor: page.nextCursor,
    };
  }

  /**
   * Liste les capacités d'une connexion appartenant au fournisseur du chemin.
   *
   * Les filtres parent fournis dans la query ne peuvent pas élargir le scope
   * de l'URI; le service impose toujours les UUID du chemin.
   *
   * @param ctx Contexte authentifié transmis au dépôt.
   * @param providerId UUID du fournisseur parent.
   * @param connectionId UUID de la connexion enfant.
   * @param query Filtres et curseur validés.
   * @returns Page limitée à la connexion du fournisseur.
   * @throws NotFoundException si la relation parent-enfant est absente.
   */
  async listForConnection(
    ctx: RequestContext,
    providerId: string,
    connectionId: string,
    query: ListCapabilitiesQuery,
  ): Promise<ListCapabilitiesResponse> {
    await this.requireConnection(ctx, connectionId, providerId);
    const page = await this.repo.list(ctx, {
      ...query,
      providerId,
      connectionId,
    });
    return {
      items: page.rows.map(toCapabilityResponse),
      nextCursor: page.nextCursor,
    };
  }

  /**
   * Consulte une capacité en vérifiant les relations de son URI imbriquée.
   *
   * @param ctx Contexte authentifié transmis au dépôt.
   * @param providerId UUID du fournisseur parent.
   * @param connectionId UUID de la connexion parent.
   * @param id UUID de la capacité.
   * @returns Projection publique complète.
   * @throws NotFoundException si la capacité n'est pas enfant de ces parents.
   */
  async findForConnection(
    ctx: RequestContext,
    providerId: string,
    connectionId: string,
    id: string,
  ): Promise<CapabilityResponse> {
    const record = await this.repo.findById(ctx, id, connectionId, providerId);
    if (!record) throw new NotFoundException('Capacité introuvable.');
    return toCapabilityResponse(record);
  }

  /**
   * Crée une capacité sur une connexion du fournisseur parent.
   *
   * @param ctx Contexte authentifié transmis au dépôt.
   * @param providerId UUID du fournisseur parent.
   * @param connectionId UUID de connexion issu du chemin.
   * @param dto Charge validée et normalisée par Zod.
   * @returns Projection complète de la capacité créée.
   * @throws NotFoundException si la connexion ou le type référencé est absent.
   * @throws BadRequestException si le mode ne correspond pas à la connexion.
   */
  async create(
    ctx: RequestContext,
    providerId: string,
    connectionId: string,
    dto: CreateCapabilityDto,
  ): Promise<CapabilityResponse> {
    const connection = await this.requireConnection(
      ctx,
      connectionId,
      providerId,
    );
    const capabilityType = await this.repo.findCapabilityType(
      ctx,
      dto.capabilityCode,
    );
    if (!capabilityType) {
      throw new NotFoundException('Type de capacité introuvable.');
    }

    validateCapabilityState(connection, dto.mode, dto.isEnabled);
    const record = await this.repo.create(ctx, connectionId, dto);
    return toCapabilityResponse(record);
  }

  /**
   * Met à jour un état de capacité après vérification de ses parents.
   *
   * Le code métier reste immuable pour ne pas invalider les routes qui
   * associent l'identifiant de capacité à ce code.
   *
   * @param ctx Contexte authentifié transmis au dépôt.
   * @param providerId UUID du fournisseur parent.
   * @param connectionId UUID de la connexion parent.
   * @param id UUID de la capacité à modifier.
   * @param dto Patch validé; au moins un paramètre doit être fourni.
   * @returns Projection complète mise à jour.
   * @throws NotFoundException si la capacité ou sa relation est absente.
   * @throws BadRequestException si le nouvel état viole les règles de mode.
   */
  async update(
    ctx: RequestContext,
    providerId: string,
    connectionId: string,
    id: string,
    dto: UpdateCapabilityDto,
  ): Promise<CapabilityResponse> {
    const current = await this.repo.findById(ctx, id, connectionId, providerId);
    if (!current) throw new NotFoundException('Capacité introuvable.');

    const mode = dto.mode ?? current.mode;
    const isEnabled = dto.isEnabled ?? current.isEnabled;
    if (dto.mode !== undefined || dto.isEnabled !== undefined) {
      validateCapabilityState(
        {
          environment: current.connectionEnvironment,
          isEnabled: current.connectionEnabled,
          accessConfirmed: current.accessConfirmed,
        },
        mode,
        isEnabled,
      );
    }

    const updated = await this.repo.update(
      ctx,
      id,
      connectionId,
      providerId,
      dto,
    );
    if (!updated) throw new NotFoundException('Capacité introuvable.');
    return toCapabilityResponse(updated);
  }

  /**
   * Supprime une capacité désactivée et non référencée par une route.
   *
   * @param ctx Contexte authentifié transmis au dépôt.
   * @param providerId UUID du fournisseur parent.
   * @param connectionId UUID de la connexion parent.
   * @param id UUID de la capacité.
   * @returns Aucun contenu après suppression effective.
   * @throws NotFoundException si la capacité n'existe pas sous ces parents.
   * @throws ConflictException si la capacité est active ou utilisée.
   */
  async delete(
    ctx: RequestContext,
    providerId: string,
    connectionId: string,
    id: string,
  ): Promise<void> {
    const current = await this.repo.findById(ctx, id, connectionId, providerId);
    if (!current) throw new NotFoundException('Capacité introuvable.');
    if (current.isEnabled) {
      throw new ConflictException({
        type: 'https://guc.cm/errors/integration-capability-enabled',
        title: 'Capacité active',
        status: 409,
        detail:
          'Désactivez la capacité avant de la supprimer afin d’éviter une interruption non contrôlée.',
        code: 'integrations.capability_enabled',
      });
    }

    const deleted = await this.repo.delete(ctx, id, connectionId, providerId);
    if (deleted) return;

    const remaining = await this.repo.findById(
      ctx,
      id,
      connectionId,
      providerId,
    );
    if (remaining?.isEnabled) {
      throw new ConflictException({
        type: 'https://guc.cm/errors/integration-capability-enabled',
        title: 'Capacité activée pendant la suppression',
        status: 409,
        detail:
          'La capacité a été activée par une opération concurrente; désactivez-la avant de réessayer.',
        code: 'integrations.capability_enabled',
      });
    }
    if (remaining) {
      throw new ConflictException({
        type: 'https://guc.cm/errors/integration-capability-delete-conflict',
        title: 'Suppression de capacité impossible',
        status: 409,
        detail:
          'La capacité est référencée par une route et ne peut pas être supprimée.',
        code: 'integrations.capability_in_use',
      });
    }
    throw new NotFoundException('Capacité introuvable.');
  }

  /**
   * Vérifie qu'une connexion existe sous le fournisseur donné.
   *
   * @param ctx Contexte authentifié transmis au dépôt.
   * @param connectionId UUID de connexion.
   * @param providerId UUID parent attendu.
   * @returns Projection non secrète des attributs nécessaires aux règles.
   * @throws NotFoundException si la relation ne correspond pas.
   */
  private async requireConnection(
    ctx: RequestContext,
    connectionId: string,
    providerId: string,
  ): Promise<CapabilityConnection> {
    const connection = await this.repo.findConnection(
      ctx,
      connectionId,
      providerId,
    );
    if (!connection) {
      throw new NotFoundException('Connexion du fournisseur introuvable.');
    }
    return connection;
  }

  /**
   * Détecte les parents inexistants fournis aux filtres transversaux.
   *
   * @param ctx Contexte authentifié transmis au dépôt.
   * @param query Filtres de liste à vérifier.
   * @throws NotFoundException si le fournisseur ou la connexion est absent.
   */
  private async assertListParentsExist(
    ctx: RequestContext,
    query: ListCapabilitiesQuery,
  ): Promise<void> {
    if (query.providerId) {
      const exists = await this.repo.providerExists(ctx, query.providerId);
      if (!exists) throw new NotFoundException('Fournisseur introuvable.');
    }
    if (query.connectionId) {
      const connection = await this.repo.findConnection(
        ctx,
        query.connectionId,
        query.providerId,
      );
      if (!connection) throw new NotFoundException('Connexion introuvable.');
    }
  }
}

/**
 * Vérifie que le mode et l'activation sont compatibles avec la connexion.
 *
 * Ces règles reflètent le trigger `integration_capability_guard`; la base
 * reste l'autorité finale pour couvrir les modifications concurrentes.
 *
 * @param connection État courant non secret de la connexion parente.
 * @param mode Mode de la capacité après application du patch.
 * @param isEnabled État d'activation de la capacité après patch.
 * @throws BadRequestException lorsque le mode exige une connexion incompatible.
 */
function validateCapabilityState(
  connection: Pick<
    CapabilityConnection,
    'environment' | 'isEnabled' | 'accessConfirmed'
  >,
  mode: CapabilityRecord['mode'],
  isEnabled: boolean,
): void {
  if (isEnabled && mode === 'disabled') {
    throw new BadRequestException({
      type: 'https://guc.cm/errors/integration-capability-disabled-mode',
      title: 'Mode désactivé incompatible',
      status: 400,
      detail:
        'Une capacité activée doit utiliser un mode autre que `disabled`.',
      code: 'integrations.capability_disabled_mode',
    });
  }
  if (mode === 'sandbox' && connection.environment !== 'sandbox') {
    throw new BadRequestException({
      type: 'https://guc.cm/errors/integration-capability-sandbox-required',
      title: 'Connexion sandbox requise',
      status: 400,
      detail:
        'Le mode `sandbox` exige une connexion déclarée dans l’environnement sandbox.',
      code: 'integrations.capability_sandbox_required',
    });
  }
  if (
    isEnabled &&
    mode === 'live' &&
    (connection.environment !== 'production' ||
      !connection.isEnabled ||
      !connection.accessConfirmed)
  ) {
    throw new BadRequestException({
      type: 'https://guc.cm/errors/integration-capability-live-proof-required',
      title: 'Connexion de production non prête',
      status: 400,
      detail:
        'Une capacité `live` activée exige une connexion production active avec accès confirmé.',
      code: 'integrations.capability_live_proof_required',
    });
  }
}

/**
 * Convertit une ligne interne en projection publique sans donnée technique SQL.
 *
 * @param record Ligne retournée par la projection explicite du dépôt.
 * @returns Objet conforme au DTO OpenAPI.
 */
function toCapabilityResponse(record: CapabilityRecord): CapabilityResponse {
  return {
    id: record.id,
    providerId: record.providerId,
    providerCode: record.providerCode,
    connectionId: record.connectionId,
    connectionCode: record.connectionCode,
    connectionEnvironment: record.connectionEnvironment,
    connectionEnabled: record.connectionEnabled,
    accessConfirmed: record.accessConfirmed,
    capabilityCode: record.capabilityCode,
    category: record.category,
    description: record.description,
    mode: record.mode,
    isEnabled: record.isEnabled,
    timeoutMs: record.timeoutMs,
    maxRetries: record.maxRetries,
    breakerThreshold: record.breakerThreshold,
    breakerCooldownSeconds: record.breakerCooldownSeconds,
    lastVerifiedAt: record.lastVerifiedAt,
  };
}
