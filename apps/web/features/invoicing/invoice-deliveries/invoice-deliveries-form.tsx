'use client';

/**
 * Rôle : Formulaire de `invoice_deliveries` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/invoicing/invoice-deliveries/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : invoice_deliveries
 *
 * À implémenter :
 *   - export function Form({ initial, onSubmit })
 *
 * À respecter :
 *   - react-hook-form + Zod resolver.
 *   - Le serveur reste l'autorité de validation.
 *
 * Migrations d'origine : 0019_channels_security
 */
import type { ReactNode } from 'react';

export interface InvoiceDeliveriesFormProps {
  children?: ReactNode;
}

/** Composant InvoiceDeliveriesForm — squelette à compléter. */
export function InvoiceDeliveriesForm({ children }: InvoiceDeliveriesFormProps) {
  return <div data-component="invoice-deliveries-form">{children}</div>;
}
