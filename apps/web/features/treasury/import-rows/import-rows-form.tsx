'use client';

/**
 * Rôle : Formulaire de `import_rows` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/treasury/import-rows/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : import_rows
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

export interface ImportRowsFormProps {
  children?: ReactNode;
}

/** Composant ImportRowsForm — squelette à compléter. */
export function ImportRowsForm({ children }: ImportRowsFormProps) {
  return <div data-component="import-rows-form">{children}</div>;
}
