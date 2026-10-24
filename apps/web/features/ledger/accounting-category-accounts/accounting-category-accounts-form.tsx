'use client';

/**
 * Rôle : Formulaire de `accounting_category_accounts` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/ledger/accounting-category-accounts/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : accounting_category_accounts
 *
 * À implémenter :
 *   - export function Form({ initial, onSubmit })
 *
 * À respecter :
 *   - react-hook-form + Zod resolver.
 *   - Le serveur reste l'autorité de validation.
 *
 * Migrations d'origine : 0017_treasury_ledger
 */
import type { ReactNode } from 'react';

export interface AccountingCategoryAccountsFormProps {
  children?: ReactNode;
}

/** Composant AccountingCategoryAccountsForm — squelette à compléter. */
export function AccountingCategoryAccountsForm({ children }: AccountingCategoryAccountsFormProps) {
  return <div data-component="accounting-category-accounts-form">{children}</div>;
}
