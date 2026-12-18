'use client';

/**
 * Rôle : Formulaire de `organization-regime-assignments` — réservé aux valideurs de plateforme (platform.manage_references).
 *
 * Dépend de :
 *   - apps/web/features/tax/organization-regime-assignments/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : organization_regime_assignments
 *
 * À respecter :
 *   - Réservé aux rôles de plateforme.
 *   - La vraie vérification reste côté API.
 *
 * Migrations d'origine : 0005_tax_reference
 */
import type { ReactNode } from 'react';

export interface OrganizationRegimeAssignmentsFormProps {
  children?: ReactNode;
}

/** Composant OrganizationRegimeAssignmentsForm — squelette à compléter. */
export function OrganizationRegimeAssignmentsForm({
  children,
}: OrganizationRegimeAssignmentsFormProps) {
  return <div data-component="organization-regime-assignments-form">{children}</div>;
}
