'use client';

/**
 * Rôle : Parcours UI du cas d'usage `resolve-review-flag`.
 *
 * Dépend de :
 *   - apps/web/features/declarations/api/api.ts
 *
 * Ressources DB touchées : declaration_cases, declaration_events, declaration_review_flags
 *
 * À implémenter :
 *   - export function Resolve-review-flagFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0007_tax_declarations, 0016_declarations_advanced
 */
import type { ReactNode } from 'react';

export interface ResolveReviewFlagFlowProps {
  children?: ReactNode;
}

/** Composant ResolveReviewFlagFlow — squelette à compléter. */
export function ResolveReviewFlagFlow({ children }: ResolveReviewFlagFlowProps) {
  return <div data-component="resolve-review-flag-flow">{children}</div>;
}
