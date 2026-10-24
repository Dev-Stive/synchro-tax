/**
 * Rôle : Règles d'application de `integration_capabilities` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de integrations/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/integrations/integration-capabilities/integration-capabilities.repository.ts
 *   - apps/api/src/features/integrations/integration-capabilities/integration-capabilities.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : integration_capabilities
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<IntegrationCapabilitiesRow | null>
 *   - list(ctx: TenantContext, query: ListIntegrationCapabilitiesQuery): Promise<IntegrationCapabilitiesRow[]>
 *   - create(ctx: TenantContext, dto: CreateIntegrationCapabilitiesDto): Promise<IntegrationCapabilitiesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateIntegrationCapabilitiesDto): Promise<IntegrationCapabilitiesRow>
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
  IntegrationCapabilitiesRepository,
  IntegrationCapabilitiesRow,
} from './integration-capabilities.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `integration_capabilities`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class IntegrationCapabilitiesService {
  constructor(private readonly repo: IntegrationCapabilitiesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<IntegrationCapabilitiesRow> {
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
