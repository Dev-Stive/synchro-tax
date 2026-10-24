'use client';

/**
 * Rôle : Formulaire de `retention_policies` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/compliance/retention-policies/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : retention_policies
 *
 * À implémenter :
 *   - export function Form({ initial, onSubmit })
 *
 * À respecter :
 *   - react-hook-form + Zod resolver.
 *   - Le serveur reste l'autorité de validation.
 *
 * Migrations d'origine : 0019_channels_security
 */
import type { ReactNode } from 'react';

export interface RetentionPoliciesFormProps {
  children?: ReactNode;
}

/** Composant RetentionPoliciesForm — squelette à compléter. */
export function RetentionPoliciesForm({ children }: RetentionPoliciesFormProps) {
  return <div data-component="retention-policies-form">{children}</div>;
}
