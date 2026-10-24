'use client';

/**
 * Rôle : Formulaire de `employees` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/payroll/employees/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : employees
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

export interface EmployeesFormProps {
  children?: ReactNode;
}

/** Composant EmployeesForm — squelette à compléter. */
export function EmployeesForm({ children }: EmployeesFormProps) {
  return <div data-component="employees-form">{children}</div>;
}
