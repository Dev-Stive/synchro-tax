'use client';

/**
 * Rôle : Parcours UI du cas d'usage `reply-ticket`.
 *
 * Dépend de :
 *   - apps/web/features/support/api/api.ts
 *
 * Ressources DB touchées : support_tickets, support_ticket_messages
 *
 * À implémenter :
 *   - export function Reply-ticketFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0009_platform
 */
import type { ReactNode } from 'react';

export interface ReplyTicketFlowProps {
  children?: ReactNode;
}

/** Composant ReplyTicketFlow — squelette à compléter. */
export function ReplyTicketFlow({ children }: ReplyTicketFlowProps) {
  return <div data-component="reply-ticket-flow">{children}</div>;
}
