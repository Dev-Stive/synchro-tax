'use client';

/**
 * Rôle : Formulaire de `webhook_topics` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/app-platform/webhook-topics/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : webhook_topics
 *
 * À implémenter :
 *   - export function Form({ initial, onSubmit })
 *
 * À respecter :
 *   - react-hook-form + Zod resolver.
 *   - Le serveur reste l'autorité de validation.
 *
 * Migrations d'origine : 0020_app_platform
 */
import type { ReactNode } from 'react';

export interface WebhookTopicsFormProps {
  children?: ReactNode;
}

/** Composant WebhookTopicsForm — squelette à compléter. */
export function WebhookTopicsForm({ children }: WebhookTopicsFormProps) {
  return <div data-component="webhook-topics-form">{children}</div>;
}
