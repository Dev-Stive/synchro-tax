'use client';

/**
 * Rôle : Frise des 10 derniers événements d'audit (audit_events). Affiche icône, action traduite, acteur (nom ou système), objet, date relative ('il y a 2 min'). Lien vers l'objet.
 *
 * Dépend de :
 *   - apps/web/components/common/audit-timeline.tsx
 *
 * Ressources DB touchées : audit_events
 *
 * À implémenter :
 *   - export function RecentActivity({ events })
 *
 * À respecter :
 *   - Server Component OK.
 *   - Utilise formatDate avec format relative.
 *   - Ne jamais afficher l'IP ni les métadonnées complètes.
 *
 * Migrations d'origine : 0009_platform
 */
import type { ReactNode } from 'react';

export interface RecentActivityProps {
  children?: ReactNode;
  organizationId?: string;
}

/** Composant RecentActivity — squelette à compléter. */
export function RecentActivity({ children, organizationId }: RecentActivityProps) {
  return <div data-component="recent-activity">{children}</div>;
}
