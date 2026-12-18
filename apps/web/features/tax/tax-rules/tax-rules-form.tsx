'use client';

/**
 * Rôle : Formulaire de `tax-rules` — réservé aux valideurs de plateforme (platform.manage_references).
 *
 * Dépend de :
 *   - apps/web/features/tax/tax-rules/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : tax_rules
 *
 * À respecter :
 *   - Réservé aux rôles de plateforme.
 *   - La vraie vérification reste côté API.
 *
 * Migrations d'origine : 0005_tax_reference
 */
import type { ReactNode } from 'react';

export interface TaxRulesFormProps {
  children?: ReactNode;
}

/** Composant TaxRulesForm — squelette à compléter. */
export function TaxRulesForm({ children }: TaxRulesFormProps) {
  return <div data-component="tax-rules-form">{children}</div>;
}
