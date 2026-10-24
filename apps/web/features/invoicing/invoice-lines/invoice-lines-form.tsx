'use client';

/**
 * Rôle : Formulaire de `invoice_lines` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/invoicing/invoice-lines/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : invoice_lines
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

export interface InvoiceLinesFormProps {
  children?: ReactNode;
}

/** Composant InvoiceLinesForm — squelette à compléter. */
export function InvoiceLinesForm({ children }: InvoiceLinesFormProps) {
  return <div data-component="invoice-lines-form">{children}</div>;
}
