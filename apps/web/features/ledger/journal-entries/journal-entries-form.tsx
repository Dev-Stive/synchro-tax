'use client';

/**
 * Rôle : Formulaire de `journal_entries` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/ledger/journal-entries/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : journal_entries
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

export interface JournalEntriesFormProps {
  children?: ReactNode;
}

/** Composant JournalEntriesForm — squelette à compléter. */
export function JournalEntriesForm({ children }: JournalEntriesFormProps) {
  return <div data-component="journal-entries-form">{children}</div>;
}
