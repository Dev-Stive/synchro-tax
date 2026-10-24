'use client';

/**
 * Rôle : Formulaire de `integration_capabilities` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/integrations/integration-capabilities/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : integration_capabilities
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

export interface IntegrationCapabilitiesFormProps {
  children?: ReactNode;
}

/** Composant IntegrationCapabilitiesForm — squelette à compléter. */
export function IntegrationCapabilitiesForm({ children }: IntegrationCapabilitiesFormProps) {
  return <div data-component="integration-capabilities-form">{children}</div>;
}
