'use client';

/**
 * Rôle : Grille de 4 KPI (recettes, dépenses, trésorerie, échéances à venir). Utilise dashboard-summary.use-case via /v1/accounting/dashboard-summary. Layout responsive 1/2/4 colonnes. Chaque KPI affiche : libellé, valeur formatée (formatMoney), tendance (+X % avec flèche), sous-titre.
 *
 * Dépend de :
 *   - apps/web/components/dashboard/kpi-card.tsx
 *   - apps/web/features/accounting/api/api.ts
 *   - apps/web/lib/format/money.ts
 *
 * Ressources DB touchées : accounting_entries, organization_obligations
 *
 * À implémenter :
 *   - export function KpiGrid({ items }: KpiGridProps)
 *   - export function KpiGridSkeleton()
 *
 * À respecter :
 *   - Server Component OK (data passé en prop).
 *   - États : vide → message, erreur → retry.
 *   - Utilise la vue v_monthly_cashflow côté API.
 *
 * Migrations d'origine : 0004_accounting, 0007_tax_declarations
 */
import type { ReactNode } from 'react';

export interface KpiGridProps {
  children?: ReactNode;
  organizationId?: string;
}

/** Composant KpiGrid — squelette à compléter. */
export function KpiGrid({ children, organizationId }: KpiGridProps) {
  return <div data-component="kpi-grid">{children}</div>;
}
