'use client';

/**
 * Rôle : Formulaire de `api_scopes` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/app-platform/api-scopes/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : api_scopes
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

export interface ApiScopesFormProps {
  children?: ReactNode;
}

/** Composant ApiScopesForm — squelette à compléter. */
export function ApiScopesForm({ children }: ApiScopesFormProps) {
  return <div data-component="api-scopes-form">{children}</div>;
}
