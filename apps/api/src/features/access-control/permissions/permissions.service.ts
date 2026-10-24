/**
 * Rôle : Règles d'application de `permissions` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de access-control/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/access-control/permissions/permissions.repository.ts
 *   - apps/api/src/features/access-control/permissions/permissions.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : permissions
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<PermissionsRow | null>
 *   - list(ctx: TenantContext, query: ListPermissionsQuery): Promise<PermissionsRow[]>
 *   - create(ctx: TenantContext, dto: CreatePermissionsDto): Promise<PermissionsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdatePermissionsDto): Promise<PermissionsRow>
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
  PermissionsRepository,
  PermissionsRow,
} from './permissions.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `permissions`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class PermissionsService {
  constructor(private readonly repo: PermissionsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<PermissionsRow> {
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
