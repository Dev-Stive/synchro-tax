/**
 * Rôle : Règles d'application de `organization_obligations` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de tax/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/tax/organization-obligations/organization-obligations.repository.ts
 *   - apps/api/src/features/tax/organization-obligations/organization-obligations.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : organization_obligations
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<OrganizationObligationsRow | null>
 *   - list(ctx: TenantContext, query: ListOrganizationObligationsQuery): Promise<OrganizationObligationsRow[]>
 *   - create(ctx: TenantContext, dto: CreateOrganizationObligationsDto): Promise<OrganizationObligationsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateOrganizationObligationsDto): Promise<OrganizationObligationsRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0007_tax_declarations
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  OrganizationObligationsRepository,
  OrganizationObligationsRow,
} from './organization-obligations.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `organization_obligations`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class OrganizationObligationsService {
  constructor(private readonly repo: OrganizationObligationsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<OrganizationObligationsRow> {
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
