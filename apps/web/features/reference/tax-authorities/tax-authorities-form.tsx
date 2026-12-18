'use client';

/**
 * Rôle : Formulaire de `tax_authorities` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/reference/tax-authorities/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : tax_authorities
 *
 * À implémenter :
 *   - export function Form({ initial, onSubmit })
 *
 * À respecter :
 *   - react-hook-form + Zod resolver.
 *   - Le serveur reste l'autorité de validation.
 *
 * Migrations d'origine : 0013_cemac_multicountry
 */
import type { ReactNode } from 'react';

export interface TaxAuthoritiesFormProps {
  children?: ReactNode;
}

/** Composant TaxAuthoritiesForm — squelette à compléter. */
export function TaxAuthoritiesForm({ children }: TaxAuthoritiesFormProps) {
  return <div data-component="tax-authorities-form">{children}</div>;
}
