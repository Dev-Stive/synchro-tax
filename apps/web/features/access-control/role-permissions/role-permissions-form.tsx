'use client';

/**
 * Rôle : Formulaire de `role_permissions` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/access-control/role-permissions/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : role_permissions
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

export interface RolePermissionsFormProps {
  children?: ReactNode;
}

/** Composant RolePermissionsForm — squelette à compléter. */
export function RolePermissionsForm({ children }: RolePermissionsFormProps) {
  return <div data-component="role-permissions-form">{children}</div>;
}
