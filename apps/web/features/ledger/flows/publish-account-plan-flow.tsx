'use client';

/**
 * Rôle : Parcours UI du cas d'usage `publish-account-plan`.
 *
 * Dépend de :
 *   - apps/web/features/ledger/api/api.ts
 *
 * Ressources DB touchées : account_plans, ledger_accounts, accounting_category_accounts, journals, journal_entries, journal_lines
 *
 * À implémenter :
 *   - export function Publish-account-planFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0017_treasury_ledger
 */
import type { ReactNode } from 'react';

export interface PublishAccountPlanFlowProps {
  children?: ReactNode;
}

/** Composant PublishAccountPlanFlow — squelette à compléter. */
export function PublishAccountPlanFlow({ children }: PublishAccountPlanFlowProps) {
  return <div data-component="publish-account-plan-flow">{children}</div>;
}
