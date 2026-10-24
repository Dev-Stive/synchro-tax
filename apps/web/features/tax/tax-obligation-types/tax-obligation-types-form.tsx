'use client';

/**
 * Rôle : Formulaire de `tax-obligation-types` — réservé aux valideurs de plateforme (platform.manage_references).
 *
 * Dépend de :
 *   - apps/web/features/tax/tax-obligation-types/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : tax_obligation_types
 *
 * À respecter :
 *   - Réservé aux rôles de plateforme.
 *   - La vraie vérification reste côté API.
 *
 * Migrations d'origine : 0005_tax_reference
 */
import type { ReactNode } from 'react';

export interface TaxObligationTypesFormProps {
  children?: ReactNode;
}

/** Composant TaxObligationTypesForm — squelette à compléter. */
export function TaxObligationTypesForm({ children }: TaxObligationTypesFormProps) {
  return <div data-component="tax-obligation-types-form">{children}</div>;
}
