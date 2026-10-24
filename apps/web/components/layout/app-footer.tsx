'use client';

/**
 * Rôle : Pied de page : mentions légales, politique de confidentialité, lien statut (status.guc.cm), version app. Affiché uniquement sur les pages auth et publiques — pas dans AppShell.
 *
 * À implémenter :
 *   - export function AppFooter()
 *
 * À respecter :
 *   - Server Component OK.
 *   - Ne contient aucune donnée utilisateur.
 */
import type { ReactNode } from 'react';

export interface AppFooterProps {
  children?: ReactNode;
}

/** Composant AppFooter — squelette à compléter. */
export function AppFooter({ children }: AppFooterProps) {
  return <div data-component="app-footer">{children}</div>;
}
