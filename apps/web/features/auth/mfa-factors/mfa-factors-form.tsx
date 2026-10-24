'use client';

/**
 * Rôle : Formulaire de `mfa_factors` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/auth/mfa-factors/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : mfa_factors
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

export interface MfaFactorsFormProps {
  children?: ReactNode;
}

/** Composant MfaFactorsForm — squelette à compléter. */
export function MfaFactorsForm({ children }: MfaFactorsFormProps) {
  return <div data-component="mfa-factors-form">{children}</div>;
}
