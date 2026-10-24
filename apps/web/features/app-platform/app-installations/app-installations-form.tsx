'use client';

/**
 * Rôle : Formulaire de `app_installations` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/app-platform/app-installations/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : app_installations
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

export interface AppInstallationsFormProps {
  children?: ReactNode;
}

/** Composant AppInstallationsForm — squelette à compléter. */
export function AppInstallationsForm({ children }: AppInstallationsFormProps) {
  return <div data-component="app-installations-form">{children}</div>;
}
