/**
 * Rôle : Dépôt SQL de la table `account_transactions` (feature treasury). Seul point d'accès à la table depuis l'API. Toutes les requêtes passent par TenantContextRunner pour que la RLS isole les données entre organisations. Colonnes protégées en écriture : id, organization_id, created_at, created_by, row_version. Retourne des rows typés (jamais de SELECT * non filtré).
 *
 * Dépend de :
 *   - apps/api/src/database/sql-repository.ts
 *   - apps/api/src/database/tenant-context.ts
 *
 * Ressources DB touchées : account_transactions
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<AccountTransactionsRow | null>
 *   - list(ctx: TenantContext, limit = 50, cursor?: string): Promise<{rows: AccountTransactionsRow[], nextCursor: string | null}>
 *   - create(ctx: TenantContext, dto: CreateAccountTransactionsDto): Promise<AccountTransactionsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateAccountTransactionsDto, rowVersion: number): Promise<AccountTransactionsRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - SELECT/INSERT/UPDATE/DELETE toujours paramétrés ($1, $2) — jamais d'interpolation.
 *   - Verrou optimiste : UPDATE ... WHERE id = $1 AND row_version = $2, échec → 409.
 *   - RLS appliquée par la base — set_config('app.organization_ids') fait par TenantContextRunner.
 *   - Pagination par curseur (clé composite created_at DESC, id) — pas OFFSET.
 *   - Mappe les codes SQLSTATE via pgErrorToHttp() — jamais de message PG brut remonté.
 *
 * Migrations d'origine : 0017_treasury_ledger
 */
import { Injectable } from '@nestjs/common';

import { SqlRepository } from '../../../database/sql-repository';
import { TenantContextRunner } from '../../../database/tenant-context';
import type { TenantContext } from '../../../database/tenant-context';

/** Row typé de la table account_transactions. */
export interface AccountTransactionsRow {
  id: string;
  organization_id: string;
  financial_account_id: string;
  occurred_on: string;
  amount: string;
  currency: string;
  description: string;
  external_id: string | null;
  source: 'manual' | 'import' | 'api' | 'provider';
  match_status: 'unmatched' | 'matched' | 'ignored';
  accounting_entry_id: string | null;
  import_batch_id: string | null;
  created_at: string;
}

/**
 * Dépôt SQL de la table `account_transactions`.
 * Les requêtes utilisent les helpers de SqlRepository et son runner RLS.
 */
@Injectable()
export class AccountTransactionsRepository extends SqlRepository {
  /**
   * Injecte le runner transactionnel partagé par le module base de données.
   *
   * @param runner Exécuteur utilisant le pool PostgreSQL Nest partagé
   */
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  /**
   * Cherche une ligne par identifiant.
   *
   * @param ctx Contexte tenant (RLS)
   * @param id UUID de la ligne
   * @returns La ligne trouvée, ou null
   */
  async findById(
    ctx: TenantContext,
    organizationId: string,
    id: string,
  ): Promise<AccountTransactionsRow | null> {
    return this.queryOne<AccountTransactionsRow>(
      ctx,
      `SELECT id, organization_id, financial_account_id, occurred_on, amount,
              currency, description, external_id, source, match_status,
              accounting_entry_id, import_batch_id, created_at
         FROM account_transactions
        WHERE organization_id = $1 AND id = $2`,
      [organizationId, id],
    );
  }

  /**
   * Liste paginée.
   *
   * @param ctx Contexte tenant
   * @param limit Nombre max (défaut 50, max 200)
   */
  async list(
    ctx: TenantContext,
    organizationId: string,
    limit = 50,
  ): Promise<AccountTransactionsRow[]> {
    return this.query<AccountTransactionsRow>(
      ctx,
      `SELECT id, organization_id, financial_account_id, occurred_on, amount,
              currency, description, external_id, source, match_status,
              accounting_entry_id, import_batch_id, created_at
         FROM account_transactions
        WHERE organization_id = $1
        ORDER BY occurred_on DESC, id DESC
        LIMIT $2`,
      [organizationId, Math.min(Math.max(limit, 1), 200)],
    );
  }

  // TODO: create/update/delete selon caps de la feature
}
