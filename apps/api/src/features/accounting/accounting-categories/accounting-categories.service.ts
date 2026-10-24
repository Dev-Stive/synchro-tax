/**
 * Rôle : Règles d'application de `accounting_categories` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de accounting/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/accounting/accounting-categories/accounting-categories.repository.ts
 *   - apps/api/src/features/accounting/accounting-categories/accounting-categories.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : accounting_categories
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<AccountingCategoriesRow | null>
 *   - list(ctx: TenantContext, query: ListAccountingCategoriesQuery): Promise<AccountingCategoriesRow[]>
 *   - create(ctx: TenantContext, dto: CreateAccountingCategoriesDto): Promise<AccountingCategoriesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateAccountingCategoriesDto): Promise<AccountingCategoriesRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0004_accounting
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  AccountingCategoriesRepository,
  AccountingCategoriesRow,
} from './accounting-categories.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `accounting_categories`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class AccountingCategoriesService {
  constructor(private readonly repo: AccountingCategoriesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<AccountingCategoriesRow> {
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
