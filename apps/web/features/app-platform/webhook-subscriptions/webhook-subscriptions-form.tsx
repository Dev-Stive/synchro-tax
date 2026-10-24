'use client';

/**
 * Rôle : Formulaire de `webhook_subscriptions` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/app-platform/webhook-subscriptions/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : webhook_subscriptions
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

export interface WebhookSubscriptionsFormProps {
  children?: ReactNode;
}

/** Composant WebhookSubscriptionsForm — squelette à compléter. */
export function WebhookSubscriptionsForm({ children }: WebhookSubscriptionsFormProps) {
  return <div data-component="webhook-subscriptions-form">{children}</div>;
}
