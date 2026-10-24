'use client';

/**
 * Rôle : Graphe ligne (Recharts).
 *
 * Dépend de :
 *   - recharts
 *
 * À implémenter :
 *   - export function LineChart({ data, xKey, yKeys })
 */
import type { ReactNode } from 'react';

export interface LineChartProps {
  children?: ReactNode;
}

/** Composant LineChart — squelette à compléter. */
export function LineChart({ children }: LineChartProps) {
  return <div data-component="line-chart">{children}</div>;
}
