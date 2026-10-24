'use client';

/**
 * Rôle : Parcours UI du cas d'usage `handle-provider-webhook`.
 *
 * Dépend de :
 *   - apps/web/features/payments/api/api.ts
 *
 * Ressources DB touchées : payment_providers, payment_attempts, payment_events, payment_receipts
 *
 * À implémenter :
 *   - export function Handle-provider-webhookFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0008_payments_links
 */
import type { ReactNode } from 'react';

export interface HandleProviderWebhookFlowProps {
  children?: ReactNode;
}

/** Composant HandleProviderWebhookFlow — squelette à compléter. */
export function HandleProviderWebhookFlow({ children }: HandleProviderWebhookFlowProps) {
  return <div data-component="handle-provider-webhook-flow">{children}</div>;
}
