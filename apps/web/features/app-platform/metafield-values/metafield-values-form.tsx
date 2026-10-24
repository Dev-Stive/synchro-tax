'use client';

/**
 * Rôle : Formulaire de `metafield_values` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/app-platform/metafield-values/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : metafield_values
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

export interface MetafieldValuesFormProps {
  children?: ReactNode;
}

/** Composant MetafieldValuesForm — squelette à compléter. */
export function MetafieldValuesForm({ children }: MetafieldValuesFormProps) {
  return <div data-component="metafield-values-form">{children}</div>;
}
