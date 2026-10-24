'use client';

/**
 * Rôle : Formulaire de `organizations` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/organizations/organizations/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : organizations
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

export interface OrganizationsFormProps {
  children?: ReactNode;
}

/** Composant OrganizationsForm — squelette à compléter. */
export function OrganizationsForm({ children }: OrganizationsFormProps) {
  return <div data-component="organizations-form">{children}</div>;
}
