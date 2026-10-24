'use client';

/**
 * Rôle : Formulaire de `app_credentials` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/app-platform/app-credentials/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : app_credentials
 *
 * À implémenter :
 *   - export function Form({ initial, onSubmit })
 *
 * À respecter :
 *   - react-hook-form + Zod resolver.
 *   - Le serveur reste l'autorité de validation.
 *
 * Migrations d'origine : 0020_app_platform
 */
import type { ReactNode } from 'react';

export interface AppCredentialsFormProps {
  children?: ReactNode;
}

/** Composant AppCredentialsForm — squelette à compléter. */
export function AppCredentialsForm({ children }: AppCredentialsFormProps) {
  return <div data-component="app-credentials-form">{children}</div>;
}
