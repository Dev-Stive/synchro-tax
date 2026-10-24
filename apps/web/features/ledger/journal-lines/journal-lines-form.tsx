'use client';

/**
 * Rôle : Formulaire de `journal_lines` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/ledger/journal-lines/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : journal_lines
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

export interface JournalLinesFormProps {
  children?: ReactNode;
}

/** Composant JournalLinesForm — squelette à compléter. */
export function JournalLinesForm({ children }: JournalLinesFormProps) {
  return <div data-component="journal-lines-form">{children}</div>;
}
