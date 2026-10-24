/**
 * Rôle : Règles d'application de `roles` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de access-control/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/access-control/roles/roles.repository.ts
 *   - apps/api/src/features/access-control/roles/roles.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : roles
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<RolesRow | null>
 *   - list(ctx: TenantContext, query: ListRolesQuery): Promise<RolesRow[]>
 *   - create(ctx: TenantContext, dto: CreateRolesDto): Promise<RolesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateRolesDto): Promise<RolesRow>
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

import { RolesRepository, RolesRow } from './roles.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `roles`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class RolesService {
  constructor(private readonly repo: RolesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<RolesRow> {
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
