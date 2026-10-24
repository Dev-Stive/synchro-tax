/**
 * Rôle : Règles d'application de `organization_verifications` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de organizations/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/organizations/organization-verifications/organization-verifications.repository.ts
 *   - apps/api/src/features/organizations/organization-verifications/organization-verifications.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : organization_verifications
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<OrganizationVerificationsRow | null>
 *   - list(ctx: TenantContext, query: ListOrganizationVerificationsQuery): Promise<OrganizationVerificationsRow[]>
 *   - create(ctx: TenantContext, dto: CreateOrganizationVerificationsDto): Promise<OrganizationVerificationsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateOrganizationVerificationsDto): Promise<OrganizationVerificationsRow>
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
  OrganizationVerificationsRepository,
  OrganizationVerificationsRow,
} from './organization-verifications.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `organization_verifications`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class OrganizationVerificationsService {
  constructor(private readonly repo: OrganizationVerificationsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<OrganizationVerificationsRow> {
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
