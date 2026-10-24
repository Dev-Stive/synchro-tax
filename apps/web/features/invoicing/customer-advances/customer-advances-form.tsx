'use client';

/**
 * Rôle : Formulaire de `customer_advances` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/invoicing/customer-advances/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : customer_advances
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

export interface CustomerAdvancesFormProps {
  children?: ReactNode;
}

/** Composant CustomerAdvancesForm — squelette à compléter. */
export function CustomerAdvancesForm({ children }: CustomerAdvancesFormProps) {
  return <div data-component="customer-advances-form">{children}</div>;
}
