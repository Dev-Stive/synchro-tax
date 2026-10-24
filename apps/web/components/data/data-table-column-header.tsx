'use client';

/**
 * Rôle : En-tête de colonne triable.
 *
 * À implémenter :
 *   - export function DataTableColumnHeader({ column, title })
 */
import type { ReactNode } from 'react';

export interface DataTableColumnHeaderProps {
  children?: ReactNode;
}

/** Composant DataTableColumnHeader — squelette à compléter. */
export function DataTableColumnHeader({ children }: DataTableColumnHeaderProps) {
  return <div data-component="data-table-column-header">{children}</div>;
}
