/**
 * Rôle : Règles d'application de `financial_accounts` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de treasury/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/treasury/financial-accounts/financial-accounts.repository.ts
 *   - apps/api/src/features/treasury/financial-accounts/financial-accounts.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : financial_accounts
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<FinancialAccountsRow | null>
 *   - list(ctx: TenantContext, query: ListFinancialAccountsQuery): Promise<FinancialAccountsRow[]>
 *   - create(ctx: TenantContext, dto: CreateFinancialAccountsDto): Promise<FinancialAccountsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateFinancialAccountsDto): Promise<FinancialAccountsRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0017_treasury_ledger
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  FinancialAccountsRepository,
  FinancialAccountsRow,
} from './financial-accounts.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `financial_accounts`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class FinancialAccountsService {
  constructor(private readonly repo: FinancialAccountsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    organizationId: string,
    id: string,
  ): Promise<FinancialAccountsRow> {
    const row = await this.repo.findById(ctx, organizationId, id);
    if (!row) throw new NotFoundException();
    return row;
  }

  /** Liste paginée. */
  list(ctx: TenantContext, organizationId: string, limit?: number) {
    return this.repo.list(ctx, organizationId, limit);
  }

  // TODO: create/update/delete si exposés
}
