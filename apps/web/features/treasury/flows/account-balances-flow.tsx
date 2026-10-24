'use client';

/**
 * Rôle : Parcours UI du cas d'usage `account-balances`.
 *
 * Dépend de :
 *   - apps/web/features/treasury/api/api.ts
 *
 * Ressources DB touchées : financial_accounts, account_transactions, import_batches, import_rows
 *
 * À implémenter :
 *   - export function Account-balancesFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0017_treasury_ledger
 */
import type { ReactNode } from 'react';

export interface AccountBalancesFlowProps {
  children?: ReactNode;
}

/** Composant AccountBalancesFlow — squelette à compléter. */
export function AccountBalancesFlow({ children }: AccountBalancesFlowProps) {
  return <div data-component="account-balances-flow">{children}</div>;
}
