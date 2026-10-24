'use client';

/**
 * Rôle : Graphe aire (Recharts).
 *
 * Dépend de :
 *   - recharts
 *
 * À implémenter :
 *   - export function AreaChart({ data, xKey, yKeys })
 */
import type { ReactNode } from 'react';

export interface AreaChartProps {
  children?: ReactNode;
}

/** Composant AreaChart — squelette à compléter. */
export function AreaChart({ children }: AreaChartProps) {
  return <div data-component="area-chart">{children}</div>;
}
