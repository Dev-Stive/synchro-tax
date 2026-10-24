'use client';

/**
 * Rôle : Parcours UI du cas d'usage `approve-declaration`.
 *
 * Dépend de :
 *   - apps/web/features/declarations/api/api.ts
 *
 * Ressources DB touchées : declaration_cases, declaration_events, declaration_review_flags
 *
 * À implémenter :
 *   - export function Approve-declarationFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0007_tax_declarations, 0016_declarations_advanced
 */
import type { ReactNode } from 'react';

export interface ApproveDeclarationFlowProps {
  children?: ReactNode;
}

/** Composant ApproveDeclarationFlow — squelette à compléter. */
export function ApproveDeclarationFlow({ children }: ApproveDeclarationFlowProps) {
  return <div data-component="approve-declaration-flow">{children}</div>;
}
