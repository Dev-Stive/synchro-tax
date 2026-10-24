'use client';

/**
 * Rôle : Parcours UI du cas d'usage `open-ticket`.
 *
 * Dépend de :
 *   - apps/web/features/support/api/api.ts
 *
 * Ressources DB touchées : support_tickets, support_ticket_messages
 *
 * À implémenter :
 *   - export function Open-ticketFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0009_platform
 */
import type { ReactNode } from 'react';

export interface OpenTicketFlowProps {
  children?: ReactNode;
}

/** Composant OpenTicketFlow — squelette à compléter. */
export function OpenTicketFlow({ children }: OpenTicketFlowProps) {
  return <div data-component="open-ticket-flow">{children}</div>;
}
