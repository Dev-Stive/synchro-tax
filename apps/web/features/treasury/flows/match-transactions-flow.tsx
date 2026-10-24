'use client';

/**
 * Rôle : Parcours UI du cas d'usage `match-transactions`.
 *
 * Dépend de :
 *   - apps/web/features/treasury/api/api.ts
 *
 * Ressources DB touchées : financial_accounts, account_transactions, import_batches, import_rows
 *
 * À implémenter :
 *   - export function Match-transactionsFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0017_treasury_ledger
 */
import type { ReactNode } from 'react';

export interface MatchTransactionsFlowProps {
  children?: ReactNode;
}

/** Composant MatchTransactionsFlow — squelette à compléter. */
export function MatchTransactionsFlow({ children }: MatchTransactionsFlowProps) {
  return <div data-component="match-transactions-flow">{children}</div>;
}
