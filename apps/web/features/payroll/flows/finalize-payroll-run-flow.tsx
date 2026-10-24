'use client';

/**
 * Rôle : Parcours UI du cas d'usage `finalize-payroll-run`.
 *
 * Dépend de :
 *   - apps/web/features/payroll/api/api.ts
 *
 * Ressources DB touchées : employees, payroll_runs, payroll_lines
 *
 * À implémenter :
 *   - export function Finalize-payroll-runFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0018_commerce_payroll
 */
import type { ReactNode } from 'react';

export interface FinalizePayrollRunFlowProps {
  children?: ReactNode;
}

/** Composant FinalizePayrollRunFlow — squelette à compléter. */
export function FinalizePayrollRunFlow({ children }: FinalizePayrollRunFlowProps) {
  return <div data-component="finalize-payroll-run-flow">{children}</div>;
}
