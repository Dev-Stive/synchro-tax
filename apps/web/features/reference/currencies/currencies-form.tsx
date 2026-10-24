'use client';

/**
 * Rôle : Formulaire de `currencies` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/reference/currencies/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : currencies
 *
 * À implémenter :
 *   - export function Form({ initial, onSubmit })
 *
 * À respecter :
 *   - react-hook-form + Zod resolver.
 *   - Le serveur reste l'autorité de validation.
 *
 * Migrations d'origine : 0003_organizations_access
 */
import type { ReactNode } from 'react';

export interface CurrenciesFormProps {
  children?: ReactNode;
}

/** Composant CurrenciesForm — squelette à compléter. */
export function CurrenciesForm({ children }: CurrenciesFormProps) {
  return <div data-component="currencies-form">{children}</div>;
}
