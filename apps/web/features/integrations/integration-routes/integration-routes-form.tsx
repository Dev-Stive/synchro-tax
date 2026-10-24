'use client';

/**
 * Rôle : Formulaire de `integration_routes` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/integrations/integration-routes/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : integration_routes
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

export interface IntegrationRoutesFormProps {
  children?: ReactNode;
}

/** Composant IntegrationRoutesForm — squelette à compléter. */
export function IntegrationRoutesForm({ children }: IntegrationRoutesFormProps) {
  return <div data-component="integration-routes-form">{children}</div>;
}
