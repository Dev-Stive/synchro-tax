'use client';

/**
 * Rôle : Parcours UI du cas d'usage `mark-read`.
 *
 * Dépend de :
 *   - apps/web/features/notifications/api/api.ts
 *
 * Ressources DB touchées : notifications, notification_deliveries, notification_preferences, message_templates
 *
 * À implémenter :
 *   - export function Mark-readFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0009_platform, 0019_channels_security
 */
import type { ReactNode } from 'react';

export interface MarkReadFlowProps {
  children?: ReactNode;
}

/** Composant MarkReadFlow — squelette à compléter. */
export function MarkReadFlow({ children }: MarkReadFlowProps) {
  return <div data-component="mark-read-flow">{children}</div>;
}
