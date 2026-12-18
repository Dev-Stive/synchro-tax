/**
 * Rôle : Règles d'application de `ledger_accounts` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de ledger/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/ledger/ledger-accounts/ledger-accounts.repository.ts
 *   - apps/api/src/features/ledger/ledger-accounts/ledger-accounts.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : ledger_accounts
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<LedgerAccountsRow | null>
 *   - list(ctx: TenantContext, query: ListLedgerAccountsQuery): Promise<LedgerAccountsRow[]>
 *   - create(ctx: TenantContext, dto: CreateLedgerAccountsDto): Promise<LedgerAccountsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateLedgerAccountsDto): Promise<LedgerAccountsRow>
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
  LedgerAccountsRepository,
  LedgerAccountsRow,
} from './ledger-accounts.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `ledger_accounts`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class LedgerAccountsService {
  constructor(private readonly repo: LedgerAccountsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<LedgerAccountsRow> {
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
