'use client';

/**
 * Rôle : Parcours UI du cas d'usage `reconcile-pending`.
 *
 * Dépend de :
 *   - apps/web/features/payments/api/api.ts
 *
 * Ressources DB touchées : payment_providers, payment_attempts, payment_events, payment_receipts
 *
 * À implémenter :
 *   - export function Reconcile-pendingFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0008_payments_links
 */
import type { ReactNode } from 'react';

export interface ReconcilePendingFlowProps {
  children?: ReactNode;
}

/** Composant ReconcilePendingFlow — squelette à compléter. */
export function ReconcilePendingFlow({ children }: ReconcilePendingFlowProps) {
  return <div data-component="reconcile-pending-flow">{children}</div>;
}
