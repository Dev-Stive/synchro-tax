'use client';

/**
 * Rôle : Parcours UI du cas d'usage `record-confirmation`.
 *
 * Dépend de :
 *   - apps/web/features/declarations/api/api.ts
 *
 * Ressources DB touchées : declaration_cases, declaration_events, declaration_review_flags
 *
 * À implémenter :
 *   - export function Record-confirmationFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0007_tax_declarations, 0016_declarations_advanced
 */
import type { ReactNode } from 'react';

export interface RecordConfirmationFlowProps {
  children?: ReactNode;
}

/** Composant RecordConfirmationFlow — squelette à compléter. */
export function RecordConfirmationFlow({ children }: RecordConfirmationFlowProps) {
  return <div data-component="record-confirmation-flow">{children}</div>;
}
