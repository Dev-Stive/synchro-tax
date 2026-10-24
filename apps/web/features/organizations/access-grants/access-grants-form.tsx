'use client';

/**
 * Rôle : Formulaire de `access_grants` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/organizations/access-grants/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : access_grants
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

export interface AccessGrantsFormProps {
  children?: ReactNode;
}

/** Composant AccessGrantsForm — squelette à compléter. */
export function AccessGrantsForm({ children }: AccessGrantsFormProps) {
  return <div data-component="access-grants-form">{children}</div>;
}
