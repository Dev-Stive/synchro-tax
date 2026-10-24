'use client';

/**
 * Rôle : Fil d'Ariane basé sur pathname. Segments traduits via i18n (namespace breadcrumb). Dernier segment en aria-current=page.
 *
 * Dépend de :
 *   - apps/web/i18n/navigation.ts
 *
 * À implémenter :
 *   - export function AppBreadcrumb()
 *
 * À respecter :
 *   - Server Component OK (pas de state).
 *   - Accessibilité : aria-label='Fil d\'Ariane'.
 *   - Masqué sur /fr/o/{org}/dashboard (niveau racine).
 */
import type { ReactNode } from 'react';

export interface AppBreadcrumbProps {
  children?: ReactNode;
}

/** Composant AppBreadcrumb — squelette à compléter. */
export function AppBreadcrumb({ children }: AppBreadcrumbProps) {
  return <div data-component="app-breadcrumb">{children}</div>;
}
