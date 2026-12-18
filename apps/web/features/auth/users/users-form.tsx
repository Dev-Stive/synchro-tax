'use client';

/**
 * Rôle : Formulaire de `users` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/auth/users/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : users
 *
 * À implémenter :
 *   - export function Form({ initial, onSubmit })
 *
 * À respecter :
 *   - react-hook-form + Zod resolver.
 *   - Le serveur reste l'autorité de validation.
 *
 * Migrations d'origine : 0002_identity
 */
import type { ReactNode } from 'react';

export interface UsersFormProps {
  children?: ReactNode;
}

/** Composant UsersForm — squelette à compléter. */
export function UsersForm({ children }: UsersFormProps) {
  return <div data-component="users-form">{children}</div>;
}
