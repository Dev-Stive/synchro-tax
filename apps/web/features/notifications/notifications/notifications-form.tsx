'use client';

/**
 * Rôle : Formulaire de `notifications`.
 *
 * Dépend de :
 *   - apps/web/features/notifications/notifications/schema.ts
 *
 * Ressources DB touchées : notifications
 *
 * À respecter :
 *   - message_templates = platform admin uniquement.
 *   - notifications/preferences = self-service.
 *   - notification_deliveries = lecture seule.
 *
 * Migrations d'origine : 0009_platform
 */
import type { ReactNode } from 'react';

export interface NotificationsFormProps {
  children?: ReactNode;
}

/** Composant NotificationsForm — squelette à compléter. */
export function NotificationsForm({ children }: NotificationsFormProps) {
  return <div data-component="notifications-form">{children}</div>;
}
