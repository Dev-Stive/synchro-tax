'use client';

/**
 * Rôle : Formulaire de `app_listings` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/app-platform/app-listings/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : app_listings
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

export interface AppListingsFormProps {
  children?: ReactNode;
}

/** Composant AppListingsForm — squelette à compléter. */
export function AppListingsForm({ children }: AppListingsFormProps) {
  return <div data-component="app-listings-form">{children}</div>;
}
