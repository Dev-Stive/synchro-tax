/**
 * Rôle : Règles d'application de `retention_policies` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de compliance/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/compliance/retention-policies/retention-policies.repository.ts
 *   - apps/api/src/features/compliance/retention-policies/retention-policies.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : retention_policies
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<RetentionPoliciesRow | null>
 *   - list(ctx: TenantContext, query: ListRetentionPoliciesQuery): Promise<RetentionPoliciesRow[]>
 *   - create(ctx: TenantContext, dto: CreateRetentionPoliciesDto): Promise<RetentionPoliciesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateRetentionPoliciesDto): Promise<RetentionPoliciesRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0019_channels_security
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  RetentionPoliciesRepository,
  RetentionPoliciesRow,
} from './retention-policies.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `retention_policies`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class RetentionPoliciesService {
  constructor(private readonly repo: RetentionPoliciesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<RetentionPoliciesRow> {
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
