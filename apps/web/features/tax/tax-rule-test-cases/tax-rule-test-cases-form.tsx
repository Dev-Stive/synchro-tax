'use client';

/**
 * Rôle : Formulaire de `tax-rule-test-cases` — réservé aux valideurs de plateforme (platform.manage_references).
 *
 * Dépend de :
 *   - apps/web/features/tax/tax-rule-test-cases/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : tax_rule_test_cases
 *
 * À respecter :
 *   - Réservé aux rôles de plateforme.
 *   - La vraie vérification reste côté API.
 *
 * Migrations d'origine : 0005_tax_reference
 */
import type { ReactNode } from 'react';

export interface TaxRuleTestCasesFormProps {
  children?: ReactNode;
}

/** Composant TaxRuleTestCasesForm — squelette à compléter. */
export function TaxRuleTestCasesForm({ children }: TaxRuleTestCasesFormProps) {
  return <div data-component="tax-rule-test-cases-form">{children}</div>;
}
