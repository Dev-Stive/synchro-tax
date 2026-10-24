/**
 * Rôle : Cas d'usage `account-balances` de la feature treasury. Une transaction unique ; erreurs DB traduites ; audit de l'action. Expose execute(ctx, input) qui orchestre le dépôt + les services.
 *
 * Dépend de :
 *   - apps/api/src/features/treasury/treasury.module.ts
 *
 * Ressources DB touchées : financial_accounts, account_transactions, import_batches, import_rows
 *
 * À implémenter :
 *   - async execute(ctx: TenantContext, input: Account-balancesInput): Promise<Account-balancesResult
 *
 * À respecter :
 *   - Idempotence si l'action peut être rejouée (création, transmission).
 *   - Ne jamais faire confiance à l'input client pour un identifiant.
 *   - Toute transition de statut valide state_transitions en base.
 *
 * Migrations d'origine : 0017_treasury_ledger
 */
import { Injectable } from '@nestjs/common';

export interface AccountBalancesInput {
  // TODO: champs d'entrée
}

export interface AccountBalancesResult {
  // TODO: champs de sortie
}

/** Cas d'usage `account-balances` — transaction unique, audit. */
@Injectable()
export class AccountBalancesUseCase {
  /**
   * Exécute le cas d'usage.
   *
   * @param _ctx Contexte tenant
   * @param _input Données d'entrée validées
   */
  async execute(
    _ctx: unknown,
    _input: AccountBalancesInput,
  ): Promise<AccountBalancesResult> {
    throw new Error('Not implemented: account-balances');
  }
}
