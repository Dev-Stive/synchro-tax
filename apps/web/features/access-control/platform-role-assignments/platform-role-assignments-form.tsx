'use client';

/**
 * Rôle : Formulaire de `platform_role_assignments` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/access-control/platform-role-assignments/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : platform_role_assignments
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

export interface PlatformRoleAssignmentsFormProps {
  children?: ReactNode;
}

/** Composant PlatformRoleAssignmentsForm — squelette à compléter. */
export function PlatformRoleAssignmentsForm({ children }: PlatformRoleAssignmentsFormProps) {
  return <div data-component="platform-role-assignments-form">{children}</div>;
}
