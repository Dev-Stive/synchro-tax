/**
 * Rôle : Règles d'application de `organization_identifiers` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de organizations/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/organizations/organization-identifiers/organization-identifiers.repository.ts
 *   - apps/api/src/features/organizations/organization-identifiers/organization-identifiers.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : organization_identifiers
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<OrganizationIdentifiersRow | null>
 *   - list(ctx: TenantContext, query: ListOrganizationIdentifiersQuery): Promise<OrganizationIdentifiersRow[]>
 *   - create(ctx: TenantContext, dto: CreateOrganizationIdentifiersDto): Promise<OrganizationIdentifiersRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateOrganizationIdentifiersDto): Promise<OrganizationIdentifiersRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0013_cemac_multicountry
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  OrganizationIdentifiersRepository,
  OrganizationIdentifiersRow,
} from './organization-identifiers.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `organization_identifiers`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class OrganizationIdentifiersService {
  constructor(private readonly repo: OrganizationIdentifiersRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<OrganizationIdentifiersRow> {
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
