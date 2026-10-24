/**
 * Rôle : Règles d'application de `access_grants` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de organizations/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/organizations/access-grants/access-grants.repository.ts
 *   - apps/api/src/features/organizations/access-grants/access-grants.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : access_grants
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<AccessGrantsRow | null>
 *   - list(ctx: TenantContext, query: ListAccessGrantsQuery): Promise<AccessGrantsRow[]>
 *   - create(ctx: TenantContext, dto: CreateAccessGrantsDto): Promise<AccessGrantsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateAccessGrantsDto): Promise<AccessGrantsRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0003_organizations_access
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  AccessGrantsRepository,
  AccessGrantsRow,
} from './access-grants.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `access_grants`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class AccessGrantsService {
  constructor(private readonly repo: AccessGrantsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<AccessGrantsRow> {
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
