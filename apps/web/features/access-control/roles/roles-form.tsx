'use client';

/**
 * Rôle : Formulaire de `roles` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/access-control/roles/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : roles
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

export interface RolesFormProps {
  children?: ReactNode;
}

/** Composant RolesForm — squelette à compléter. */
export function RolesForm({ children }: RolesFormProps) {
  return <div data-component="roles-form">{children}</div>;
}
