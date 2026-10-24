'use client';

/**
 * Rôle : Formulaire de `app_subscriptions` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/app-platform/app-subscriptions/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : app_subscriptions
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

export interface AppSubscriptionsFormProps {
  children?: ReactNode;
}

/** Composant AppSubscriptionsForm — squelette à compléter. */
export function AppSubscriptionsForm({ children }: AppSubscriptionsFormProps) {
  return <div data-component="app-subscriptions-form">{children}</div>;
}
