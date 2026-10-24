/**
 * Rôle : Règles d'application de `integration_providers` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de integrations/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/integrations/integration-providers/integration-providers.repository.ts
 *   - apps/api/src/features/integrations/integration-providers/integration-providers.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : integration_providers
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<IntegrationProvidersRow | null>
 *   - list(ctx: TenantContext, query: ListIntegrationProvidersQuery): Promise<IntegrationProvidersRow[]>
 *   - create(ctx: TenantContext, dto: CreateIntegrationProvidersDto): Promise<IntegrationProvidersRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateIntegrationProvidersDto): Promise<IntegrationProvidersRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0015_integration_routing
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  IntegrationProvidersRepository,
  IntegrationProvidersRow,
} from './integration-providers.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `integration_providers`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class IntegrationProvidersService {
  constructor(private readonly repo: IntegrationProvidersRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<IntegrationProvidersRow> {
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
