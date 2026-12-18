'use client';

/**
 * Rôle : Formulaire de `tax-rule-sets` — réservé aux valideurs de plateforme (platform.manage_references).
 *
 * Dépend de :
 *   - apps/web/features/tax/tax-rule-sets/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : tax_rule_sets
 *
 * À respecter :
 *   - Réservé aux rôles de plateforme.
 *   - La vraie vérification reste côté API.
 *
 * Migrations d'origine : 0005_tax_reference
 */
import type { ReactNode } from 'react';

export interface TaxRuleSetsFormProps {
  children?: ReactNode;
}

/** Composant TaxRuleSetsForm — squelette à compléter. */
export function TaxRuleSetsForm({ children }: TaxRuleSetsFormProps) {
  return <div data-component="tax-rule-sets-form">{children}</div>;
}
