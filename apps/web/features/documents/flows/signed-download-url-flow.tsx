'use client';

/**
 * Rôle : Parcours UI du cas d'usage `signed-download-url`.
 *
 * Dépend de :
 *   - apps/web/features/documents/api/api.ts
 *
 * Ressources DB touchées : documents, document_links, document_timestamps
 *
 * À implémenter :
 *   - export function Signed-download-urlFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0004_accounting, 0008_payments_links, 0016_declarations_advanced
 */
import type { ReactNode } from 'react';

export interface SignedDownloadUrlFlowProps {
  children?: ReactNode;
}

/** Composant SignedDownloadUrlFlow — squelette à compléter. */
export function SignedDownloadUrlFlow({ children }: SignedDownloadUrlFlowProps) {
  return <div data-component="signed-download-url-flow">{children}</div>;
}
