'use client';

/**
 * Rôle : Formulaire de `account_transactions` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/treasury/account-transactions/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : account_transactions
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

export interface AccountTransactionsFormProps {
  children?: ReactNode;
}

/** Composant AccountTransactionsForm — squelette à compléter. */
export function AccountTransactionsForm({ children }: AccountTransactionsFormProps) {
  return <div data-component="account-transactions-form">{children}</div>;
}
