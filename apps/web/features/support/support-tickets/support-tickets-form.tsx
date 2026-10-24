'use client';

/**
 * Rôle : Formulaire de `support_tickets` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/support/support-tickets/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : support_tickets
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

export interface SupportTicketsFormProps {
  children?: ReactNode;
}

/** Composant SupportTicketsForm — squelette à compléter. */
export function SupportTicketsForm({ children }: SupportTicketsFormProps) {
  return <div data-component="support-tickets-form">{children}</div>;
}
