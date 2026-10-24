'use client';

/**
 * Rôle : Parcours UI du cas d'usage `dashboard-summary`.
 *
 * Dépend de :
 *   - apps/web/features/accounting/api/api.ts
 *
 * Ressources DB touchées : accounting_categories, accounting_periods, accounting_entries, business_parties, catalog_items, document_sequences
 *
 * À implémenter :
 *   - export function Dashboard-summaryFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0001_foundation, 0004_accounting, 0018_commerce_payroll
 */
import type { ReactNode } from 'react';

export interface DashboardSummaryFlowProps {
  children?: ReactNode;
}

/** Composant DashboardSummaryFlow — squelette à compléter. */
export function DashboardSummaryFlow({ children }: DashboardSummaryFlowProps) {
  return <div data-component="dashboard-summary-flow">{children}</div>;
}
