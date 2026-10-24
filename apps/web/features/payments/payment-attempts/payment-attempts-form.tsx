'use client';

/**
 * Rôle : Formulaire de `payment_attempts` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/payments/payment-attempts/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : payment_attempts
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

export interface PaymentAttemptsFormProps {
  children?: ReactNode;
}

/** Composant PaymentAttemptsForm — squelette à compléter. */
export function PaymentAttemptsForm({ children }: PaymentAttemptsFormProps) {
  return <div data-component="payment-attempts-form">{children}</div>;
}
