'use client';

/**
 * Rôle : Parcours UI du cas d'usage `upload-document`.
 *
 * Dépend de :
 *   - apps/web/features/documents/api/api.ts
 *
 * Ressources DB touchées : documents, document_links, document_timestamps
 *
 * À implémenter :
 *   - export function Upload-documentFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0004_accounting, 0008_payments_links, 0016_declarations_advanced
 */
import type { ReactNode } from 'react';

export interface UploadDocumentFlowProps {
  children?: ReactNode;
}

/** Composant UploadDocumentFlow — squelette à compléter. */
export function UploadDocumentFlow({ children }: UploadDocumentFlowProps) {
  return <div data-component="upload-document-flow">{children}</div>;
}
