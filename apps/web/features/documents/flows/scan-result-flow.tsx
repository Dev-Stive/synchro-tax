'use client';

/**
 * Rôle : Parcours UI du cas d'usage `scan-result`.
 *
 * Dépend de :
 *   - apps/web/features/documents/api/api.ts
 *
 * Ressources DB touchées : documents, document_links, document_timestamps
 *
 * À implémenter :
 *   - export function Scan-resultFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0004_accounting, 0008_payments_links, 0016_declarations_advanced
 */
import type { ReactNode } from 'react';

export interface ScanResultFlowProps {
  children?: ReactNode;
}

/** Composant ScanResultFlow — squelette à compléter. */
export function ScanResultFlow({ children }: ScanResultFlowProps) {
  return <div data-component="scan-result-flow">{children}</div>;
}
