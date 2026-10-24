'use client';

/**
 * Rôle : Formulaire de `import_batches` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/treasury/import-batches/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : import_batches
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

export interface ImportBatchesFormProps {
  children?: ReactNode;
}

/** Composant ImportBatchesForm — squelette à compléter. */
export function ImportBatchesForm({ children }: ImportBatchesFormProps) {
  return <div data-component="import-batches-form">{children}</div>;
}
