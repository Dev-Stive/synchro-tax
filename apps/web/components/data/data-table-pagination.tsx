'use client';

/**
 * Rôle : Pagination curseur précédent/suivant.
 *
 * À implémenter :
 *   - export function DataTablePagination({ table })
 */
import type { ReactNode } from 'react';

export interface DataTablePaginationProps {
  children?: ReactNode;
}

/** Composant DataTablePagination — squelette à compléter. */
export function DataTablePagination({ children }: DataTablePaginationProps) {
  return <div data-component="data-table-pagination">{children}</div>;
}
