'use client';

/**
 * Rôle : Formulaire de `api_rate_limit_policies` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/app-platform/api-rate-limit-policies/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : api_rate_limit_policies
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

export interface ApiRateLimitPoliciesFormProps {
  children?: ReactNode;
}

/** Composant ApiRateLimitPoliciesForm — squelette à compléter. */
export function ApiRateLimitPoliciesForm({ children }: ApiRateLimitPoliciesFormProps) {
  return <div data-component="api-rate-limit-policies-form">{children}</div>;
}
