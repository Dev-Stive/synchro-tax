'use client';

/**
 * Rôle : Menu d'actions par ligne.
 *
 * À implémenter :
 *   - export function DataTableRowActions({ row })
 */
import type { ReactNode } from 'react';

export interface DataTableRowActionsProps {
  children?: ReactNode;
}

/** Composant DataTableRowActions — squelette à compléter. */
export function DataTableRowActions({ children }: DataTableRowActionsProps) {
  return <div data-component="data-table-row-actions">{children}</div>;
}
