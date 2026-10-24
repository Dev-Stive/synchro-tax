/**
 * Rôle : Règles d'application de `api_idempotency_keys` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de compliance/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/compliance/api-idempotency-keys/api-idempotency-keys.repository.ts
 *   - apps/api/src/features/compliance/api-idempotency-keys/api-idempotency-keys.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : api_idempotency_keys
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<ApiIdempotencyKeysRow | null>
 *   - list(ctx: TenantContext, query: ListApiIdempotencyKeysQuery): Promise<ApiIdempotencyKeysRow[]>
 *   - create(ctx: TenantContext, dto: CreateApiIdempotencyKeysDto): Promise<ApiIdempotencyKeysRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateApiIdempotencyKeysDto): Promise<ApiIdempotencyKeysRow>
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
  ApiIdempotencyKeysRepository,
  ApiIdempotencyKeysRow,
} from './api-idempotency-keys.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `api_idempotency_keys`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class ApiIdempotencyKeysService {
  constructor(private readonly repo: ApiIdempotencyKeysRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<ApiIdempotencyKeysRow> {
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
