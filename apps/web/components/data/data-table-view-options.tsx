'use client';

/**
 * Rôle : Sélection de colonnes visibles.
 *
 * À implémenter :
 *   - export function DataTableViewOptions({ table })
 */
import type { ReactNode } from 'react';

export interface DataTableViewOptionsProps {
  children?: ReactNode;
}

/** Composant DataTableViewOptions — squelette à compléter. */
export function DataTableViewOptions({ children }: DataTableViewOptionsProps) {
  return <div data-component="data-table-view-options">{children}</div>;
}
