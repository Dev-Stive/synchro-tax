'use client';

/**
 * Rôle : Formulaire de `invoice_payments` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/invoicing/invoice-payments/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : invoice_payments
 *
 * À implémenter :
 *   - export function Form({ initial, onSubmit })
 *
 * À respecter :
 *   - react-hook-form + Zod resolver.
 *   - Le serveur reste l'autorité de validation.
 *
 * Migrations d'origine : 0008_payments_links
 */
import type { ReactNode } from 'react';

export interface InvoicePaymentsFormProps {
  children?: ReactNode;
}

/** Composant InvoicePaymentsForm — squelette à compléter. */
export function InvoicePaymentsForm({ children }: InvoicePaymentsFormProps) {
  return <div data-component="invoice-payments-form">{children}</div>;
}
