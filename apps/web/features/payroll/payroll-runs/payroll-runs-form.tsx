'use client';

/**
 * Rôle : Formulaire de `payroll_runs` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/payroll/payroll-runs/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : payroll_runs
 *
 * À implémenter :
 *   - export function Form({ initial, onSubmit })
 *
 * À respecter :
 *   - react-hook-form + Zod resolver.
 *   - Le serveur reste l'autorité de validation.
 *
 * Migrations d'origine : 0018_commerce_payroll
 */
import type { ReactNode } from 'react';

export interface PayrollRunsFormProps {
  children?: ReactNode;
}

/** Composant PayrollRunsForm — squelette à compléter. */
export function PayrollRunsForm({ children }: PayrollRunsFormProps) {
  return <div data-component="payroll-runs-form">{children}</div>;
}
