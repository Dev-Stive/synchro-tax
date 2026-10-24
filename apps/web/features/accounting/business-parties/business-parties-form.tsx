'use client';

/**
 * Rôle : Formulaire de `business_parties` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/accounting/business-parties/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : business_parties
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

export interface BusinessPartiesFormProps {
  children?: ReactNode;
}

/** Composant BusinessPartiesForm — squelette à compléter. */
export function BusinessPartiesForm({ children }: BusinessPartiesFormProps) {
  return <div data-component="business-parties-form">{children}</div>;
}
