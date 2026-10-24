'use client';

/**
 * Rôle : Formulaire de `notification-deliveries`.
 *
 * Dépend de :
 *   - apps/web/features/notifications/notification-deliveries/schema.ts
 *
 * Ressources DB touchées : notification_deliveries
 *
 * À respecter :
 *   - message_templates = platform admin uniquement.
 *   - notifications/preferences = self-service.
 *   - notification_deliveries = lecture seule.
 *
 * Migrations d'origine : 0009_platform
 */
import type { ReactNode } from 'react';

export interface NotificationDeliveriesFormProps {
  children?: ReactNode;
}

/** Composant NotificationDeliveriesForm — squelette à compléter. */
export function NotificationDeliveriesForm({ children }: NotificationDeliveriesFormProps) {
  return <div data-component="notification-deliveries-form">{children}</div>;
}
