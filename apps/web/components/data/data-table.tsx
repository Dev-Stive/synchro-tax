'use client';

/**
 * Rôle : Table générique TanStack (tri, filtres, pagination curseur).
 *
 * Dépend de :
 *   - apps/web/components/data/data-table-toolbar.tsx
 *   - apps/web/components/data/data-table-pagination.tsx
 *
 * À implémenter :
 *   - export function DataTable<T>({ columns, data, ... })
 */
import type { ReactNode } from 'react';

export interface DataTableProps {
  children?: ReactNode;
}

/** Composant DataTable — squelette à compléter. */
export function DataTable({ children }: DataTableProps) {
  return <div data-component="data-table">{children}</div>;
}
