'use client';

/**
 * Rôle : Formulaire de `metafield_definitions` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/app-platform/metafield-definitions/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : metafield_definitions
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

export interface MetafieldDefinitionsFormProps {
  children?: ReactNode;
}

/** Composant MetafieldDefinitionsForm — squelette à compléter. */
export function MetafieldDefinitionsForm({ children }: MetafieldDefinitionsFormProps) {
  return <div data-component="metafield-definitions-form">{children}</div>;
}
