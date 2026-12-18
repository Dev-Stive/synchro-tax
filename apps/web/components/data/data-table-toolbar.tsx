'use client';

/**
 * Rôle : Barre d'outils (recherche, filtres, vue).
 *
 * À implémenter :
 *   - export function DataTableToolbar({ table })
 */
import type { ReactNode } from 'react';

export interface DataTableToolbarProps {
  children?: ReactNode;
}

/** Composant DataTableToolbar — squelette à compléter. */
export function DataTableToolbar({ children }: DataTableToolbarProps) {
  return <div data-component="data-table-toolbar">{children}</div>;
}
