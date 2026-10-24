'use client';

/**
 * Rôle : Parcours UI du cas d'usage `convert-quote`.
 *
 * Dépend de :
 *   - apps/web/features/invoicing/api/api.ts
 *
 * Ressources DB touchées : invoices, invoice_lines, invoice_payments, invoice_deliveries, customer_advances, advance_applications, credit_note_applications
 *
 * À implémenter :
 *   - export function Convert-quoteFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0006_invoicing, 0008_payments_links, 0018_commerce_payroll, 0019_channels_security
 */
import type { ReactNode } from 'react';

export interface ConvertQuoteFlowProps {
  children?: ReactNode;
}

/** Composant ConvertQuoteFlow — squelette à compléter. */
export function ConvertQuoteFlow({ children }: ConvertQuoteFlowProps) {
  return <div data-component="convert-quote-flow">{children}</div>;
}
