'use client';

/**
 * Rôle : Parcours UI du cas d'usage `initiate-payment`.
 *
 * Dépend de :
 *   - apps/web/features/payments/api/api.ts
 *
 * Ressources DB touchées : payment_providers, payment_attempts, payment_events, payment_receipts
 *
 * À implémenter :
 *   - export function Initiate-paymentFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0008_payments_links
 */
import type { ReactNode } from 'react';

export interface InitiatePaymentFlowProps {
  children?: ReactNode;
}

/** Composant InitiatePaymentFlow — squelette à compléter. */
export function InitiatePaymentFlow({ children }: InitiatePaymentFlowProps) {
  return <div data-component="initiate-payment-flow">{children}</div>;
}
