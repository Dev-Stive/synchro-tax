'use client';

/**
 * Rôle : Formulaire de `extension_points` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/app-platform/extension-points/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : extension_points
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

export interface ExtensionPointsFormProps {
  children?: ReactNode;
}

/** Composant ExtensionPointsForm — squelette à compléter. */
export function ExtensionPointsForm({ children }: ExtensionPointsFormProps) {
  return <div data-component="extension-points-form">{children}</div>;
}
