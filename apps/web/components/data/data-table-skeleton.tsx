'use client';

/**
 * Rôle : Squelette de table.
 *
 * À implémenter :
 *   - export function DataTableSkeleton()
 */
import type { ReactNode } from 'react';

export interface DataTableSkeletonProps {
  children?: ReactNode;
}

/** Composant DataTableSkeleton — squelette à compléter. */
export function DataTableSkeleton({ children }: DataTableSkeletonProps) {
  return <div data-component="data-table-skeleton">{children}</div>;
}
