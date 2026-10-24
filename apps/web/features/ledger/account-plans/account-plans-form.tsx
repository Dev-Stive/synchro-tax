'use client';

/**
 * Rôle : Formulaire de `account_plans` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/ledger/account-plans/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : account_plans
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

export interface AccountPlansFormProps {
  children?: ReactNode;
}

/** Composant AccountPlansForm — squelette à compléter. */
export function AccountPlansForm({ children }: AccountPlansFormProps) {
  return <div data-component="account-plans-form">{children}</div>;
}
