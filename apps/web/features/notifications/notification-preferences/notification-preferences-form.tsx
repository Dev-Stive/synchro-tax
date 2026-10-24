'use client';

/**
 * Rôle : Formulaire de `notification-preferences`.
 *
 * Dépend de :
 *   - apps/web/features/notifications/notification-preferences/schema.ts
 *
 * Ressources DB touchées : notification_preferences
 *
 * À respecter :
 *   - message_templates = platform admin uniquement.
 *   - notifications/preferences = self-service.
 *   - notification_deliveries = lecture seule.
 *
 * Migrations d'origine : 0019_channels_security
 */
import type { ReactNode } from 'react';

export interface NotificationPreferencesFormProps {
  children?: ReactNode;
}

/** Composant NotificationPreferencesForm — squelette à compléter. */
export function NotificationPreferencesForm({ children }: NotificationPreferencesFormProps) {
  return <div data-component="notification-preferences-form">{children}</div>;
}
