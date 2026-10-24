'use client';

/**
 * Rôle : Formulaire de `financial_accounts` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/treasury/financial-accounts/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : financial_accounts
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

export interface FinancialAccountsFormProps {
  children?: ReactNode;
}

/** Composant FinancialAccountsForm — squelette à compléter. */
export function FinancialAccountsForm({ children }: FinancialAccountsFormProps) {
  return <div data-component="financial-accounts-form">{children}</div>;
}
