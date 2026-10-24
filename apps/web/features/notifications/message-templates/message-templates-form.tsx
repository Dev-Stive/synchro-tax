'use client';

/**
 * Rôle : Formulaire de `message-templates`.
 *
 * Dépend de :
 *   - apps/web/features/notifications/message-templates/schema.ts
 *
 * Ressources DB touchées : message_templates
 *
 * À respecter :
 *   - message_templates = platform admin uniquement.
 *   - notifications/preferences = self-service.
 *   - notification_deliveries = lecture seule.
 *
 * Migrations d'origine : 0019_channels_security
 */
import type { ReactNode } from 'react';

export interface MessageTemplatesFormProps {
  children?: ReactNode;
}

/** Composant MessageTemplatesForm — squelette à compléter. */
export function MessageTemplatesForm({ children }: MessageTemplatesFormProps) {
  return <div data-component="message-templates-form">{children}</div>;
}
