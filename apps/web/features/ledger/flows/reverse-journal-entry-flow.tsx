'use client';

/**
 * Rôle : Parcours UI du cas d'usage `reverse-journal-entry`.
 *
 * Dépend de :
 *   - apps/web/features/ledger/api/api.ts
 *
 * Ressources DB touchées : account_plans, ledger_accounts, accounting_category_accounts, journals, journal_entries, journal_lines
 *
 * À implémenter :
 *   - export function Reverse-journal-entryFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0017_treasury_ledger
 */
import type { ReactNode } from 'react';

export interface ReverseJournalEntryFlowProps {
  children?: ReactNode;
}

/** Composant ReverseJournalEntryFlow — squelette à compléter. */
export function ReverseJournalEntryFlow({ children }: ReverseJournalEntryFlowProps) {
  return <div data-component="reverse-journal-entry-flow">{children}</div>;
}
