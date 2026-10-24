'use client';

/**
 * Rôle : Layout split-screen des maquettes : formulaire à gauche (max-w-md), argumentaire à droite (citation, chiffres, illustration). Header minimal avec logo + LocaleSwitcher. Fond bleu marine #123B63 côté argumentaire. RTL auto.
 *
 * Dépend de :
 *   - apps/web/components/layout/locale-switcher.tsx
 *
 * À implémenter :
 *   - export function AuthSplitLayout({ children, side })
 *
 * À respecter :
 *   - Server Component OK (pas de state).
 *   - Mobile : argumentaire caché, formulaire pleine largeur.
 *   - Accessibilité : skip-link, focus first input.
 */
import type { ReactNode } from 'react';

export interface AuthSplitLayoutProps {
  children?: ReactNode;
}

/** Composant AuthSplitLayout — squelette à compléter. */
export function AuthSplitLayout({ children }: AuthSplitLayoutProps) {
  return <div data-component="auth-split-layout">{children}</div>;
}
