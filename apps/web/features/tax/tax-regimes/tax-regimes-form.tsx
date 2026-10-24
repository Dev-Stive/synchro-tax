'use client';

/**
 * Rôle : Formulaire de `tax-regimes` — réservé aux valideurs de plateforme (platform.manage_references).
 *
 * Dépend de :
 *   - apps/web/features/tax/tax-regimes/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : tax_regimes
 *
 * À respecter :
 *   - Réservé aux rôles de plateforme.
 *   - La vraie vérification reste côté API.
 *
 * Migrations d'origine : 0005_tax_reference
 */
import type { ReactNode } from 'react';

export interface TaxRegimesFormProps {
  children?: ReactNode;
}

/** Composant TaxRegimesForm — squelette à compléter. */
export function TaxRegimesForm({ children }: TaxRegimesFormProps) {
  return <div data-component="tax-regimes-form">{children}</div>;
}
