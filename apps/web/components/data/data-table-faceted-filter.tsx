'use client';

/**
 * Rôle : Filtre facetté multi-valeurs.
 *
 * À implémenter :
 *   - export function DataTableFacetedFilter({ column, title, options })
 */
import type { ReactNode } from 'react';

export interface DataTableFacetedFilterProps {
  children?: ReactNode;
}

/** Composant DataTableFacetedFilter — squelette à compléter. */
export function DataTableFacetedFilter({ children }: DataTableFacetedFilterProps) {
  return <div data-component="data-table-faceted-filter">{children}</div>;
}
