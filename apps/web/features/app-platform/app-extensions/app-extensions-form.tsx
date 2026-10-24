'use client';

/**
 * Rôle : Formulaire de `app_extensions` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/app-platform/app-extensions/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : app_extensions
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

export interface AppExtensionsFormProps {
  children?: ReactNode;
}

/** Composant AppExtensionsForm — squelette à compléter. */
export function AppExtensionsForm({ children }: AppExtensionsFormProps) {
  return <div data-component="app-extensions-form">{children}</div>;
}
