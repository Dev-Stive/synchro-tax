'use client';

/**
 * Rôle : Formulaire de `integration_connections` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/integrations/integration-connections/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : integration_connections
 *
 * À implémenter :
 *   - export function Form({ initial, onSubmit })
 *
 * À respecter :
 *   - react-hook-form + Zod resolver.
 *   - Le serveur reste l'autorité de validation.
 *
 * Migrations d'origine : 0008_payments_links
 */
import type { ReactNode } from 'react';

export interface IntegrationConnectionsFormProps {
  children?: ReactNode;
}

/** Composant IntegrationConnectionsForm — squelette à compléter. */
export function IntegrationConnectionsForm({ children }: IntegrationConnectionsFormProps) {
  return <div data-component="integration-connections-form">{children}</div>;
}
