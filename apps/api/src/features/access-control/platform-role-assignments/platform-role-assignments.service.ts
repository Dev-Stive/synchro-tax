/**
 * Rôle : Règles d'application de `platform_role_assignments` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de access-control/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/access-control/platform-role-assignments/platform-role-assignments.repository.ts
 *   - apps/api/src/features/access-control/platform-role-assignments/platform-role-assignments.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : platform_role_assignments
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<PlatformRoleAssignmentsRow | null>
 *   - list(ctx: TenantContext, query: ListPlatformRoleAssignmentsQuery): Promise<PlatformRoleAssignmentsRow[]>
 *   - create(ctx: TenantContext, dto: CreatePlatformRoleAssignmentsDto): Promise<PlatformRoleAssignmentsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdatePlatformRoleAssignmentsDto): Promise<PlatformRoleAssignmentsRow>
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
  PlatformRoleAssignmentsRepository,
  PlatformRoleAssignmentsRow,
} from './platform-role-assignments.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `platform_role_assignments`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class PlatformRoleAssignmentsService {
  constructor(private readonly repo: PlatformRoleAssignmentsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<PlatformRoleAssignmentsRow> {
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
