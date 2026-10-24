'use client';

/**
 * Rôle : Parcours UI du cas d'usage `correct-entry`.
 *
 * Dépend de :
 *   - apps/web/features/accounting/api/api.ts
 *
 * Ressources DB touchées : accounting_categories, accounting_periods, accounting_entries, business_parties, catalog_items, document_sequences
 *
 * À implémenter :
 *   - export function Correct-entryFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0001_foundation, 0004_accounting, 0018_commerce_payroll
 */
import type { ReactNode } from 'react';

export interface CorrectEntryFlowProps {
  children?: ReactNode;
}

/** Composant CorrectEntryFlow — squelette à compléter. */
export function CorrectEntryFlow({ children }: CorrectEntryFlowProps) {
  return <div data-component="correct-entry-flow">{children}</div>;
}
