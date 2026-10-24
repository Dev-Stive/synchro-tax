'use client';

/**
 * Rôle : Formulaire de `integration_providers` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/integrations/integration-providers/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : integration_providers
 *
 * À implémenter :
 *   - export function Form({ initial, onSubmit })
 *
 * À respecter :
 *   - react-hook-form + Zod resolver.
 *   - Le serveur reste l'autorité de validation.
 *
 * Migrations d'origine : 0015_integration_routing
 */
import type { ReactNode } from 'react';

export interface IntegrationProvidersFormProps {
  children?: ReactNode;
}

/** Composant IntegrationProvidersForm — squelette à compléter. */
export function IntegrationProvidersForm({ children }: IntegrationProvidersFormProps) {
  return <div data-component="integration-providers-form">{children}</div>;
}
