'use client';

/**
 * Rôle : Formulaire de `journals` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/ledger/journals/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : journals
 *
 * À implémenter :
 *   - export function Form({ initial, onSubmit })
 *
 * À respecter :
 *   - react-hook-form + Zod resolver.
 *   - Le serveur reste l'autorité de validation.
 *
 * Migrations d'origine : 0017_treasury_ledger
 */
import type { ReactNode } from 'react';

export interface JournalsFormProps {
  children?: ReactNode;
}

/** Composant JournalsForm — squelette à compléter. */
export function JournalsForm({ children }: JournalsFormProps) {
  return <div data-component="journals-form">{children}</div>;
}
