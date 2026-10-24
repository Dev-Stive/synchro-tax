'use client';

/**
 * Rôle : Parcours UI du cas d'usage `apply-credit-note`.
 *
 * Dépend de :
 *   - apps/web/features/invoicing/api/api.ts
 *
 * Ressources DB touchées : invoices, invoice_lines, invoice_payments, invoice_deliveries, customer_advances, advance_applications, credit_note_applications
 *
 * À implémenter :
 *   - export function Apply-credit-noteFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0006_invoicing, 0008_payments_links, 0018_commerce_payroll, 0019_channels_security
 */
import type { ReactNode } from 'react';

export interface ApplyCreditNoteFlowProps {
  children?: ReactNode;
}

/** Composant ApplyCreditNoteFlow — squelette à compléter. */
export function ApplyCreditNoteFlow({ children }: ApplyCreditNoteFlowProps) {
  return <div data-component="apply-credit-note-flow">{children}</div>;
}
