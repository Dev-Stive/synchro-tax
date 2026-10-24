'use client';

/**
 * Rôle : Formulaire de `app_access_tokens` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/app-platform/app-access-tokens/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : app_access_tokens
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

export interface AppAccessTokensFormProps {
  children?: ReactNode;
}

/** Composant AppAccessTokensForm — squelette à compléter. */
export function AppAccessTokensForm({ children }: AppAccessTokensFormProps) {
  return <div data-component="app-access-tokens-form">{children}</div>;
}
