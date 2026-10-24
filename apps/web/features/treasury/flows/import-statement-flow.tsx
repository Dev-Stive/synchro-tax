'use client';

/**
 * Rôle : Parcours UI du cas d'usage `import-statement`.
 *
 * Dépend de :
 *   - apps/web/features/treasury/api/api.ts
 *
 * Ressources DB touchées : financial_accounts, account_transactions, import_batches, import_rows
 *
 * À implémenter :
 *   - export function Import-statementFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0017_treasury_ledger
 */
import type { ReactNode } from 'react';

export interface ImportStatementFlowProps {
  children?: ReactNode;
}

/** Composant ImportStatementFlow — squelette à compléter. */
export function ImportStatementFlow({ children }: ImportStatementFlowProps) {
  return <div data-component="import-statement-flow">{children}</div>;
}
