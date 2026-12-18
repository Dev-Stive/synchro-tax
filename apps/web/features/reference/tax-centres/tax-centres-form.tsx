'use client';

/**
 * Rôle : Formulaire de `tax_centres` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/reference/tax-centres/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : tax_centres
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

export interface TaxCentresFormProps {
  children?: ReactNode;
}

/** Composant TaxCentresForm — squelette à compléter. */
export function TaxCentresForm({ children }: TaxCentresFormProps) {
  return <div data-component="tax-centres-form">{children}</div>;
}
