'use client';

/**
 * Rôle : Formulaire de `locales` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/reference/locales/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : locales
 *
 * À implémenter :
 *   - export function Form({ initial, onSubmit })
 *
 * À respecter :
 *   - react-hook-form + Zod resolver.
 *   - Le serveur reste l'autorité de validation.
 *
 * Migrations d'origine : 0013_cemac_multicountry
 */
import type { ReactNode } from 'react';

export interface LocalesFormProps {
  children?: ReactNode;
}

/** Composant LocalesForm — squelette à compléter. */
export function LocalesForm({ children }: LocalesFormProps) {
  return <div data-component="locales-form">{children}</div>;
}
