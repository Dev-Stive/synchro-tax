'use client';

/**
 * Rôle : Colonnes de table pour `metafield_definitions`.
 *
 * Dépend de :
 *   - apps/web/components/common/status-badge.tsx
 *   - apps/web/components/common/money-amount.tsx
 *
 * Ressources DB touchées : metafield_definitions
 *
 * À implémenter :
 *   - export const columns: ColumnDef<T>[]
 *
 * À respecter :
 *   - Montants via MoneyAmount, dates via DateDisplay.
 *   - Jamais de couleur seule — toujours icône + texte.
 *
 * Migrations d'origine : 0020_app_platform
 */
import type { ReactNode } from 'react';

export interface ColumnsProps {
  children?: ReactNode;
}

/** Composant Columns — squelette à compléter. */
export function Columns({ children }: ColumnsProps) {
  return <div data-component="columns">{children}</div>;
}
