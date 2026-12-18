'use client';

/**
 * Rôle : Formulaire de `identifier_schemes` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/reference/identifier-schemes/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : identifier_schemes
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

export interface IdentifierSchemesFormProps {
  children?: ReactNode;
}

/** Composant IdentifierSchemesForm — squelette à compléter. */
export function IdentifierSchemesForm({ children }: IdentifierSchemesFormProps) {
  return <div data-component="identifier-schemes-form">{children}</div>;
}
