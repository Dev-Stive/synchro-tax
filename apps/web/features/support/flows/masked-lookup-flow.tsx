'use client';

/**
 * Rôle : Parcours UI du cas d'usage `masked-lookup`.
 *
 * Dépend de :
 *   - apps/web/features/support/api/api.ts
 *
 * Ressources DB touchées : support_tickets, support_ticket_messages
 *
 * À implémenter :
 *   - export function Masked-lookupFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0009_platform
 */
import type { ReactNode } from 'react';

export interface MaskedLookupFlowProps {
  children?: ReactNode;
}

/** Composant MaskedLookupFlow — squelette à compléter. */
export function MaskedLookupFlow({ children }: MaskedLookupFlowProps) {
  return <div data-component="masked-lookup-flow">{children}</div>;
}
