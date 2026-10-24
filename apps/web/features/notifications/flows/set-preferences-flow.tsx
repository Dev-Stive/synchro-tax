'use client';

/**
 * Rôle : Parcours UI du cas d'usage `set-preferences`.
 *
 * Dépend de :
 *   - apps/web/features/notifications/api/api.ts
 *
 * Ressources DB touchées : notifications, notification_deliveries, notification_preferences, message_templates
 *
 * À implémenter :
 *   - export function Set-preferencesFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0009_platform, 0019_channels_security
 */
import type { ReactNode } from 'react';

export interface SetPreferencesFlowProps {
  children?: ReactNode;
}

/** Composant SetPreferencesFlow — squelette à compléter. */
export function SetPreferencesFlow({ children }: SetPreferencesFlowProps) {
  return <div data-component="set-preferences-flow">{children}</div>;
}
