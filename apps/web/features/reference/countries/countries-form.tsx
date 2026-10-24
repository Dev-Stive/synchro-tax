'use client';

/**
 * Rôle : Formulaire de `countries` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/reference/countries/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : countries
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

export interface CountriesFormProps {
  children?: ReactNode;
}

/** Composant CountriesForm — squelette à compléter. */
export function CountriesForm({ children }: CountriesFormProps) {
  return <div data-component="countries-form">{children}</div>;
}
