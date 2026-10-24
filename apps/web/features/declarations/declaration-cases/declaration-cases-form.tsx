'use client';

/**
 * Rôle : Formulaire de `declaration_cases` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/declarations/declaration-cases/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : declaration_cases
 *
 * À implémenter :
 *   - export function Form({ initial, onSubmit })
 *
 * À respecter :
 *   - react-hook-form + Zod resolver.
 *   - Le serveur reste l'autorité de validation.
 *
 * Migrations d'origine : 0007_tax_declarations
 */
import type { ReactNode } from 'react';

export interface DeclarationCasesFormProps {
  children?: ReactNode;
}

/** Composant DeclarationCasesForm — squelette à compléter. */
export function DeclarationCasesForm({ children }: DeclarationCasesFormProps) {
  return <div data-component="declaration-cases-form">{children}</div>;
}
