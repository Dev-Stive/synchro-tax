/**
 * Rôle : Règles d'application de `organization_regime_assignments` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de tax/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/tax/organization-regime-assignments/organization-regime-assignments.repository.ts
 *   - apps/api/src/features/tax/organization-regime-assignments/organization-regime-assignments.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : organization_regime_assignments
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<OrganizationRegimeAssignmentsRow | null>
 *   - list(ctx: TenantContext, query: ListOrganizationRegimeAssignmentsQuery): Promise<OrganizationRegimeAssignmentsRow[]>
 *   - create(ctx: TenantContext, dto: CreateOrganizationRegimeAssignmentsDto): Promise<OrganizationRegimeAssignmentsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateOrganizationRegimeAssignmentsDto): Promise<OrganizationRegimeAssignmentsRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0005_tax_reference
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  OrganizationRegimeAssignmentsRepository,
  OrganizationRegimeAssignmentsRow,
} from './organization-regime-assignments.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `organization_regime_assignments`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class OrganizationRegimeAssignmentsService {
  constructor(private readonly repo: OrganizationRegimeAssignmentsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<OrganizationRegimeAssignmentsRow> {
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
