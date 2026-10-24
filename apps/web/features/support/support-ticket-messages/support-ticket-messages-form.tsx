'use client';

/**
 * Rôle : Formulaire de `support_ticket_messages` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/support/support-ticket-messages/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : support_ticket_messages
 *
 * À implémenter :
 *   - export function Form({ initial, onSubmit })
 *
 * À respecter :
 *   - react-hook-form + Zod resolver.
 *   - Le serveur reste l'autorité de validation.
 *
 * Migrations d'origine : 0009_platform
 */
import type { ReactNode } from 'react';

export interface SupportTicketMessagesFormProps {
  children?: ReactNode;
}

/** Composant SupportTicketMessagesForm — squelette à compléter. */
export function SupportTicketMessagesForm({ children }: SupportTicketMessagesFormProps) {
  return <div data-component="support-ticket-messages-form">{children}</div>;
}
