'use client';

/**
 * Rôle : Parcours UI du cas d'usage `submit-declaration`.
 *
 * Dépend de :
 *   - apps/web/features/declarations/api/api.ts
 *
 * Ressources DB touchées : declaration_cases, declaration_events, declaration_review_flags
 *
 * À implémenter :
 *   - export function Submit-declarationFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0007_tax_declarations, 0016_declarations_advanced
 */
import type { ReactNode } from 'react';

export interface SubmitDeclarationFlowProps {
  children?: ReactNode;
}

/** Composant SubmitDeclarationFlow — squelette à compléter. */
export function SubmitDeclarationFlow({ children }: SubmitDeclarationFlowProps) {
  return <div data-component="submit-declaration-flow">{children}</div>;
}
