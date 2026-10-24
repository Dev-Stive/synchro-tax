'use client';

/**
 * Rôle : Formulaire de `integration_capability_types` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/integrations/integration-capability-types/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : integration_capability_types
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

export interface IntegrationCapabilityTypesFormProps {
  children?: ReactNode;
}

/** Composant IntegrationCapabilityTypesForm — squelette à compléter. */
export function IntegrationCapabilityTypesForm({ children }: IntegrationCapabilityTypesFormProps) {
  return <div data-component="integration-capability-types-form">{children}</div>;
}
