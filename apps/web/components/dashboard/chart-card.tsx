'use client';

/**
 * Rôle : Wrapper de graphe : titre, sous-titre, période, actions (switch 3/6/12 mois). Contient le graphe (children).
 *
 * À implémenter :
 *   - export function ChartCard({ title, subtitle, period, children })
 *
 * À respecter :
 *   - Server Component OK.
 *   - Le switch de période passe par searchParams (pas de state).
 */
import type { ReactNode } from 'react';

export interface ChartCardProps {
  children?: ReactNode;
}

/** Composant ChartCard — squelette à compléter. */
export function ChartCard({ children }: ChartCardProps) {
  return <div data-component="chart-card">{children}</div>;
}
