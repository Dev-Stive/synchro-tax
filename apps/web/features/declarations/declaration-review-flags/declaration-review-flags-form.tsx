'use client';

/**
 * Rôle : Formulaire de `declaration_review_flags` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/declarations/declaration-review-flags/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : declaration_review_flags
 *
 * À implémenter :
 *   - export function Form({ initial, onSubmit })
 *
 * À respecter :
 *   - react-hook-form + Zod resolver.
 *   - Le serveur reste l'autorité de validation.
 *
 * Migrations d'origine : 0016_declarations_advanced
 */
import type { ReactNode } from 'react';

export interface DeclarationReviewFlagsFormProps {
  children?: ReactNode;
}

/** Composant DeclarationReviewFlagsForm — squelette à compléter. */
export function DeclarationReviewFlagsForm({ children }: DeclarationReviewFlagsFormProps) {
  return <div data-component="declaration-review-flags-form">{children}</div>;
}
