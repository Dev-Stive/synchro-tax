'use client';

/**
 * Rôle : Parcours UI du cas d'usage `link-document`.
 *
 * Dépend de :
 *   - apps/web/features/documents/api/api.ts
 *
 * Ressources DB touchées : documents, document_links, document_timestamps
 *
 * À implémenter :
 *   - export function Link-documentFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0004_accounting, 0008_payments_links, 0016_declarations_advanced
 */
import type { ReactNode } from 'react';

export interface LinkDocumentFlowProps {
  children?: ReactNode;
}

/** Composant LinkDocumentFlow — squelette à compléter. */
export function LinkDocumentFlow({ children }: LinkDocumentFlowProps) {
  return <div data-component="link-document-flow">{children}</div>;
}
