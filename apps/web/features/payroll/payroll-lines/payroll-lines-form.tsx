'use client';

/**
 * Rôle : Formulaire de `payroll_lines` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/payroll/payroll-lines/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : payroll_lines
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

export interface PayrollLinesFormProps {
  children?: ReactNode;
}

/** Composant PayrollLinesForm — squelette à compléter. */
export function PayrollLinesForm({ children }: PayrollLinesFormProps) {
  return <div data-component="payroll-lines-form">{children}</div>;
}
