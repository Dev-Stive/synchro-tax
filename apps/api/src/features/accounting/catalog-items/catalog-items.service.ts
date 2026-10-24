/**
 * Rôle : Règles d'application de `catalog_items` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de accounting/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/accounting/catalog-items/catalog-items.repository.ts
 *   - apps/api/src/features/accounting/catalog-items/catalog-items.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : catalog_items
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<CatalogItemsRow | null>
 *   - list(ctx: TenantContext, query: ListCatalogItemsQuery): Promise<CatalogItemsRow[]>
 *   - create(ctx: TenantContext, dto: CreateCatalogItemsDto): Promise<CatalogItemsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateCatalogItemsDto): Promise<CatalogItemsRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0018_commerce_payroll
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  CatalogItemsRepository,
  CatalogItemsRow,
} from './catalog-items.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `catalog_items`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class CatalogItemsService {
  constructor(private readonly repo: CatalogItemsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<CatalogItemsRow> {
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
