'use client';

/**
 * Rôle : Formulaire de `permissions` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/access-control/permissions/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : permissions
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

export interface PermissionsFormProps {
  children?: ReactNode;
}

/** Composant PermissionsForm — squelette à compléter. */
export function PermissionsForm({ children }: PermissionsFormProps) {
  return <div data-component="permissions-form">{children}</div>;
}
