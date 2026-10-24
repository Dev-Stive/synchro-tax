'use client';

/**
 * Rôle : Parcours UI du cas d'usage `trial-balance`.
 *
 * Dépend de :
 *   - apps/web/features/ledger/api/api.ts
 *
 * Ressources DB touchées : account_plans, ledger_accounts, accounting_category_accounts, journals, journal_entries, journal_lines
 *
 * À implémenter :
 *   - export function Trial-balanceFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0017_treasury_ledger
 */
import type { ReactNode } from 'react';

export interface TrialBalanceFlowProps {
  children?: ReactNode;
}

/** Composant TrialBalanceFlow — squelette à compléter. */
export function TrialBalanceFlow({ children }: TrialBalanceFlowProps) {
  return <div data-component="trial-balance-flow">{children}</div>;
}
