'use client';

/**
 * Rôle : Formulaire de `payment_providers` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/payments/payment-providers/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : payment_providers
 *
 * À implémenter :
 *   - export function Form({ initial, onSubmit })
 *
 * À respecter :
 *   - react-hook-form + Zod resolver.
 *   - Le serveur reste l'autorité de validation.
 *
 * Migrations d'origine : 0008_payments_links
 */
import type { ReactNode } from 'react';

export interface PaymentProvidersFormProps {
  children?: ReactNode;
}

/** Composant PaymentProvidersForm — squelette à compléter. */
export function PaymentProvidersForm({ children }: PaymentProvidersFormProps) {
  return <div data-component="payment-providers-form">{children}</div>;
}
