'use client';

/**
 * Rôle : Parcours UI du cas d'usage `prepare-payroll-run`.
 *
 * Dépend de :
 *   - apps/web/features/payroll/api/api.ts
 *
 * Ressources DB touchées : employees, payroll_runs, payroll_lines
 *
 * À implémenter :
 *   - export function Prepare-payroll-runFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0018_commerce_payroll
 */
import type { ReactNode } from 'react';

export interface PreparePayrollRunFlowProps {
  children?: ReactNode;
}

/** Composant PreparePayrollRunFlow — squelette à compléter. */
export function PreparePayrollRunFlow({ children }: PreparePayrollRunFlowProps) {
  return <div data-component="prepare-payroll-run-flow">{children}</div>;
}
