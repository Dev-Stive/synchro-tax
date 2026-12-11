/**
 * Rôle : Règles d'application de `account_transactions` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de treasury/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/treasury/account-transactions/account-transactions.repository.ts
 *   - apps/api/src/features/treasury/account-transactions/account-transactions.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : account_transactions
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<AccountTransactionsRow | null>
 *   - list(ctx: TenantContext, query: ListAccountTransactionsQuery): Promise<AccountTransactionsRow[]>
 *   - create(ctx: TenantContext, dto: CreateAccountTransactionsDto): Promise<AccountTransactionsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateAccountTransactionsDto): Promise<AccountTransactionsRow>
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
  AccountTransactionsRepository,
  AccountTransactionsRow,
} from './account-transactions.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `account_transactions`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class AccountTransactionsService {
  constructor(private readonly repo: AccountTransactionsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    organizationId: string,
    id: string,
  ): Promise<AccountTransactionsRow> {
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
