/**
 * Service applicatif de consultation administrative de la santé des intégrations.
 *
 * Ce service ne propose volontairement aucune opération de mutation. Les
 * transitions sont produites par les résultats d’exécution et la fonction
 * SQL dédiée, jamais par un endpoint CRUD administratif.
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type {
  IntegrationHealthResponse,
  ListIntegrationHealthQuery,
  ListIntegrationHealthResponse,
} from './health.dto';
import {
  IntegrationHealthRepository,
  type IntegrationHealthRecord,
} from './health.repository';

/** Coordonne les lectures plateforme et convertit les lignes en DTO API. */
@Injectable()
export class IntegrationHealthService {
  /**
   * @param repository Dépôt en lecture seule des états et métadonnées parentes.
   */
  constructor(private readonly repository: IntegrationHealthRepository) {}

  /**
   * Retourne l’état persisté associé à l’UUID d’une capacité.
   *
   * @param ctx Contexte authentifié de l’administrateur plateforme.
   * @param capabilityId UUID de capacité, également clé primaire de l’état.
   * @returns État du disjoncteur et informations parentes sans secret.
   * @throws NotFoundException si aucun résultat de santé n’a été persisté.
   */
  async findByCapabilityId(
    ctx: RequestContext,
    capabilityId: string,
  ): Promise<IntegrationHealthResponse> {
    const record = await this.repository.findByCapabilityId(ctx, capabilityId);
    if (!record) {
      throw new NotFoundException('État de santé introuvable.');
    }
    return toIntegrationHealthResponse(record);
  }

  /**
   * Liste les états persistés selon les filtres validés et la pagination keyset.
   *
   * @param ctx Contexte authentifié de l’administrateur plateforme.
   * @param query Filtres validés et paramètres de page.
   * @returns Page publique et curseur opaque de continuation.
   */
  async list(
    ctx: RequestContext,
    query: ListIntegrationHealthQuery,
  ): Promise<ListIntegrationHealthResponse> {
    const page = await this.repository.list(ctx, query);
    return {
      items: page.rows.map(toIntegrationHealthResponse),
      nextCursor: page.nextCursor,
    };
  }
}

/**
 * Convertit une projection explicite du dépôt en réponse API.
 *
 * @param record Projection de persistance sans identifiant secret ni charge fournisseur.
 * @returns Réponse conforme au contrat OpenAPI.
 */
function toIntegrationHealthResponse(
  record: IntegrationHealthRecord,
): IntegrationHealthResponse {
  return {
    capabilityId: record.capabilityId,
    capabilityCode: record.capabilityCode,
    state: record.state,
    consecutiveFailures: record.consecutiveFailures,
    lastSuccessAt: record.lastSuccessAt,
    lastFailureAt: record.lastFailureAt,
    lastErrorCode: record.lastErrorCode,
    openedAt: record.openedAt,
    nextProbeAt: record.nextProbeAt,
    updatedAt: record.updatedAt,
    connectionId: record.connectionId,
    connectionCode: record.connectionCode,
    connectionEnvironment: record.connectionEnvironment,
    providerId: record.providerId,
    providerCode: record.providerCode,
    capabilityMode: record.capabilityMode,
    capabilityEnabled: record.capabilityEnabled,
  };
}
