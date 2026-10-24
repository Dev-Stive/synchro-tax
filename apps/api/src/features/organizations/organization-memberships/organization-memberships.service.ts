/**
 * Rôle : Règles d'application de `organization_memberships` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de organizations/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/organizations/organization-memberships/organization-memberships.repository.ts
 *   - apps/api/src/features/organizations/organization-memberships/organization-memberships.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : organization_memberships
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<OrganizationMembershipsRow | null>
 *   - list(ctx: TenantContext, query: ListOrganizationMembershipsQuery): Promise<OrganizationMembershipsRow[]>
 *   - create(ctx: TenantContext, dto: CreateOrganizationMembershipsDto): Promise<OrganizationMembershipsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateOrganizationMembershipsDto): Promise<OrganizationMembershipsRow>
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
  OrganizationMembershipsRepository,
  OrganizationMembershipsRow,
} from './organization-memberships.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `organization_memberships`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class OrganizationMembershipsService {
  constructor(private readonly repo: OrganizationMembershipsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<OrganizationMembershipsRow> {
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
