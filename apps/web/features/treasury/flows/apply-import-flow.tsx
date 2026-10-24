'use client';

/**
 * Rôle : Parcours UI du cas d'usage `apply-import`.
 *
 * Dépend de :
 *   - apps/web/features/treasury/api/api.ts
 *
 * Ressources DB touchées : financial_accounts, account_transactions, import_batches, import_rows
 *
 * À implémenter :
 *   - export function Apply-importFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0017_treasury_ledger
 */
import type { ReactNode } from 'react';

export interface ApplyImportFlowProps {
  children?: ReactNode;
}

/** Composant ApplyImportFlow — squelette à compléter. */
export function ApplyImportFlow({ children }: ApplyImportFlowProps) {
  return <div data-component="apply-import-flow">{children}</div>;
}
