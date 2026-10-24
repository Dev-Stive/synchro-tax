/**
 * Rôle : Règles d'application de `api_rate_limit_policies` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de app-platform/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/app-platform/api-rate-limit-policies/api-rate-limit-policies.repository.ts
 *   - apps/api/src/features/app-platform/api-rate-limit-policies/api-rate-limit-policies.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : api_rate_limit_policies
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<ApiRateLimitPoliciesRow | null>
 *   - list(ctx: TenantContext, query: ListApiRateLimitPoliciesQuery): Promise<ApiRateLimitPoliciesRow[]>
 *   - create(ctx: TenantContext, dto: CreateApiRateLimitPoliciesDto): Promise<ApiRateLimitPoliciesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateApiRateLimitPoliciesDto): Promise<ApiRateLimitPoliciesRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0020_app_platform
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  ApiRateLimitPoliciesRepository,
  ApiRateLimitPoliciesRow,
} from './api-rate-limit-policies.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `api_rate_limit_policies`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class ApiRateLimitPoliciesService {
  constructor(private readonly repo: ApiRateLimitPoliciesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<ApiRateLimitPoliciesRow> {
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
