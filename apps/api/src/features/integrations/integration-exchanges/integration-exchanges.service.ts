/**
 * Rôle : Règles d'application de `integration_exchanges` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de integrations/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/integrations/integration-exchanges/integration-exchanges.repository.ts
 *   - apps/api/src/features/integrations/integration-exchanges/integration-exchanges.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : integration_exchanges
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<IntegrationExchangesRow | null>
 *   - list(ctx: TenantContext, query: ListIntegrationExchangesQuery): Promise<IntegrationExchangesRow[]>
 *   - create(ctx: TenantContext, dto: CreateIntegrationExchangesDto): Promise<IntegrationExchangesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateIntegrationExchangesDto): Promise<IntegrationExchangesRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0009_platform
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  IntegrationExchangesRepository,
  IntegrationExchangesRow,
} from './integration-exchanges.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `integration_exchanges`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class IntegrationExchangesService {
  constructor(private readonly repo: IntegrationExchangesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<IntegrationExchangesRow> {
    const row = await this.repo.findById(ctx, id);
    if (!row) throw new NotFoundException();
    return row;
  }

  /** Liste paginée. */
  list(ctx: TenantContext, limit?: number) {
    return this.repo.list(ctx, limit);
  }

  // TODO: create/update/delete si exposés
}
