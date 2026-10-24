'use client';

/**
 * Rôle : Parcours UI du cas d'usage `close-period`.
 *
 * Dépend de :
 *   - apps/web/features/accounting/api/api.ts
 *
 * Ressources DB touchées : accounting_categories, accounting_periods, accounting_entries, business_parties, catalog_items, document_sequences
 *
 * À implémenter :
 *   - export function Close-periodFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0001_foundation, 0004_accounting, 0018_commerce_payroll
 */
import type { ReactNode } from 'react';

export interface ClosePeriodFlowProps {
  children?: ReactNode;
}

/** Composant ClosePeriodFlow — squelette à compléter. */
export function ClosePeriodFlow({ children }: ClosePeriodFlowProps) {
  return <div data-component="close-period-flow">{children}</div>;
}
