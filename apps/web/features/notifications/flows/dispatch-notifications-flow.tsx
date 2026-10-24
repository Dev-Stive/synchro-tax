'use client';

/**
 * Rôle : Parcours UI du cas d'usage `dispatch-notifications`.
 *
 * Dépend de :
 *   - apps/web/features/notifications/api/api.ts
 *
 * Ressources DB touchées : notifications, notification_deliveries, notification_preferences, message_templates
 *
 * À implémenter :
 *   - export function Dispatch-notificationsFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0009_platform, 0019_channels_security
 */
import type { ReactNode } from 'react';

export interface DispatchNotificationsFlowProps {
  children?: ReactNode;
}

/** Composant DispatchNotificationsFlow — squelette à compléter. */
export function DispatchNotificationsFlow({ children }: DispatchNotificationsFlowProps) {
  return <div data-component="dispatch-notifications-flow">{children}</div>;
}
