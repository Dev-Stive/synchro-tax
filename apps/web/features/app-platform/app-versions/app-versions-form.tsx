'use client';

/**
 * Rôle : Formulaire de `app_versions` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/app-platform/app-versions/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : app_versions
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

export interface AppVersionsFormProps {
  children?: ReactNode;
}

/** Composant AppVersionsForm — squelette à compléter. */
export function AppVersionsForm({ children }: AppVersionsFormProps) {
  return <div data-component="app-versions-form">{children}</div>;
}
