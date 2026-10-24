'use client';

/**
 * Rôle : Formulaire de `accounting_categories` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/accounting/accounting-categories/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : accounting_categories
 *
 * À implémenter :
 *   - export function Form({ initial, onSubmit })
 *
 * À respecter :
 *   - react-hook-form + Zod resolver.
 *   - Le serveur reste l'autorité de validation.
 *
 * Migrations d'origine : 0004_accounting
 */
import type { ReactNode } from 'react';

export interface AccountingCategoriesFormProps {
  children?: ReactNode;
}

/** Composant AccountingCategoriesForm — squelette à compléter. */
export function AccountingCategoriesForm({ children }: AccountingCategoriesFormProps) {
  return <div data-component="accounting-categories-form">{children}</div>;
}
