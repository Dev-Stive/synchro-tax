'use client';

/**
 * Rôle : Formulaire de `invoices` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/invoicing/invoices/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : invoices
 *
 * À implémenter :
 *   - export function Form({ initial, onSubmit })
 *
 * À respecter :
 *   - react-hook-form + Zod resolver.
 *   - Le serveur reste l'autorité de validation.
 *
 * Migrations d'origine : 0006_invoicing
 */
import type { ReactNode } from 'react';

export interface InvoicesFormProps {
  children?: ReactNode;
}

/** Composant InvoicesForm — squelette à compléter. */
export function InvoicesForm({ children }: InvoicesFormProps) {
  return <div data-component="invoices-form">{children}</div>;
}
