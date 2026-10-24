'use client';

/**
 * Rôle : Parcours UI du cas d'usage `detect-duplicates`.
 *
 * Dépend de :
 *   - apps/web/features/accounting/api/api.ts
 *
 * Ressources DB touchées : accounting_categories, accounting_periods, accounting_entries, business_parties, catalog_items, document_sequences
 *
 * À implémenter :
 *   - export function Detect-duplicatesFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0001_foundation, 0004_accounting, 0018_commerce_payroll
 */
import type { ReactNode } from 'react';

export interface DetectDuplicatesFlowProps {
  children?: ReactNode;
}

/** Composant DetectDuplicatesFlow — squelette à compléter. */
export function DetectDuplicatesFlow({ children }: DetectDuplicatesFlowProps) {
  return <div data-component="detect-duplicates-flow">{children}</div>;
}
