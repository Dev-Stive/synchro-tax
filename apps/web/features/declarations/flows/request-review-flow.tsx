'use client';

/**
 * Rôle : Parcours UI du cas d'usage `request-review`.
 *
 * Dépend de :
 *   - apps/web/features/declarations/api/api.ts
 *
 * Ressources DB touchées : declaration_cases, declaration_events, declaration_review_flags
 *
 * À implémenter :
 *   - export function Request-reviewFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0007_tax_declarations, 0016_declarations_advanced
 */
import type { ReactNode } from 'react';

export interface RequestReviewFlowProps {
  children?: ReactNode;
}

/** Composant RequestReviewFlow — squelette à compléter. */
export function RequestReviewFlow({ children }: RequestReviewFlowProps) {
  return <div data-component="request-review-flow">{children}</div>;
}
