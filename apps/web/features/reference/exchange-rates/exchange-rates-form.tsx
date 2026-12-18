'use client';

/**
 * Rôle : Formulaire de `exchange_rates` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/reference/exchange-rates/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : exchange_rates
 *
 * À implémenter :
 *   - export function Form({ initial, onSubmit })
 *
 * À respecter :
 *   - react-hook-form + Zod resolver.
 *   - Le serveur reste l'autorité de validation.
 *
 * Migrations d'origine : 0014_multicurrency
 */
import type { ReactNode } from 'react';

export interface ExchangeRatesFormProps {
  children?: ReactNode;
}

/** Composant ExchangeRatesForm — squelette à compléter. */
export function ExchangeRatesForm({ children }: ExchangeRatesFormProps) {
  return <div data-component="exchange-rates-form">{children}</div>;
}
