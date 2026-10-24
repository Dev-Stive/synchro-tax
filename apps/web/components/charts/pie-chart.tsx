'use client';

/**
 * Rôle : Graphe camembert (Recharts).
 *
 * Dépend de :
 *   - recharts
 *
 * À implémenter :
 *   - export function PieChart({ data, nameKey, valueKey })
 */
import type { ReactNode } from 'react';

export interface PieChartProps {
  children?: ReactNode;
}

/** Composant PieChart — squelette à compléter. */
export function PieChart({ children }: PieChartProps) {
  return <div data-component="pie-chart">{children}</div>;
}
