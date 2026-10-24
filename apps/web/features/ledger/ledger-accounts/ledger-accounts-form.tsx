'use client';

/**
 * Rôle : Formulaire de `ledger_accounts` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/ledger/ledger-accounts/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : ledger_accounts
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

export interface LedgerAccountsFormProps {
  children?: ReactNode;
}

/** Composant LedgerAccountsForm — squelette à compléter. */
export function LedgerAccountsForm({ children }: LedgerAccountsFormProps) {
  return <div data-component="ledger-accounts-form">{children}</div>;
}
