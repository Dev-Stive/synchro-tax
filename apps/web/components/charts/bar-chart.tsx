'use client';

/**
 * Rôle : Graphe barres (Recharts).
 *
 * Dépend de :
 *   - recharts
 *
 * À implémenter :
 *   - export function BarChart({ data, xKey, yKey })
 */
import type { ReactNode } from 'react';

export interface BarChartProps {
  children?: ReactNode;
}

/** Composant BarChart — squelette à compléter. */
export function BarChart({ children }: BarChartProps) {
  return <div data-component="bar-chart">{children}</div>;
}
