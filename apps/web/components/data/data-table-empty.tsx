'use client';

/**
 * Rôle : État vide de table.
 *
 * À implémenter :
 *   - export function DataTableEmpty()
 */
import type { ReactNode } from 'react';

export interface DataTableEmptyProps {
  children?: ReactNode;
}

/** Composant DataTableEmpty — squelette à compléter. */
export function DataTableEmpty({ children }: DataTableEmptyProps) {
  return <div data-component="data-table-empty">{children}</div>;
}
