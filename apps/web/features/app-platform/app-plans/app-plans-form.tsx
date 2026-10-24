'use client';

/**
 * Rôle : Formulaire de `app_plans` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/app-platform/app-plans/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : app_plans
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

export interface AppPlansFormProps {
  children?: ReactNode;
}

/** Composant AppPlansForm — squelette à compléter. */
export function AppPlansForm({ children }: AppPlansFormProps) {
  return <div data-component="app-plans-form">{children}</div>;
}
