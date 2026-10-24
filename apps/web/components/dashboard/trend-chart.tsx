'use client';

/**
 * Rôle : Graphe de tendance 6 mois (Recharts LineChart). Props : data {month, income, expense}[]. Deux lignes (recettes vertes, dépenses rouges) avec tooltip partagé et légende. Échelle XAF.
 *
 * Dépend de :
 *   - recharts
 *   - apps/web/lib/format/money.ts
 *
 * Ressources DB touchées : v_monthly_cashflow
 *
 * À implémenter :
 *   - export function TrendChart({ data })
 *
 * À respecter :
 *   - 'use client' obligatoire (Recharts).
 *   - Hauteur fixe 300px.
 *   - A11y : role=img + aria-label résumant la tendance.
 *   - Respecte prefers-reduced-motion (animation désactivée).
 */
import type { ReactNode } from 'react';

export interface TrendChartProps {
  children?: ReactNode;
  organizationId?: string;
}

/** Composant TrendChart — squelette à compléter. */
export function TrendChart({ children, organizationId }: TrendChartProps) {
  return <div data-component="trend-chart">{children}</div>;
}
