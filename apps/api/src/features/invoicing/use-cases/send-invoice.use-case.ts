/**
 * Rôle : Cas d'usage `send-invoice` de la feature invoicing. Une transaction unique ; erreurs DB traduites ; audit de l'action. Expose execute(ctx, input) qui orchestre le dépôt + les services.
 *
 * Dépend de :
 *   - apps/api/src/features/invoicing/invoicing.module.ts
 *
 * Ressources DB touchées : invoices, invoice_lines, invoice_payments, invoice_deliveries, customer_advances, advance_applications, credit_note_applications
 *
 * À implémenter :
 *   - async execute(ctx: TenantContext, input: Send-invoiceInput): Promise<Send-invoiceResult
 *
 * À respecter :
 *   - Idempotence si l'action peut être rejouée (création, transmission).
 *   - Ne jamais faire confiance à l'input client pour un identifiant.
 *   - Toute transition de statut valide state_transitions en base.
 *
 * Migrations d'origine : 0006_invoicing, 0008_payments_links, 0018_commerce_payroll, 0019_channels_security
 */
import { Injectable } from '@nestjs/common';

export interface SendInvoiceInput {
  // TODO: champs d'entrée
}

export interface SendInvoiceResult {
  // TODO: champs de sortie
}

/** Cas d'usage `send-invoice` — transaction unique, audit. */
@Injectable()
export class SendInvoiceUseCase {
  /**
   * Exécute le cas d'usage.
   *
   * @param _ctx Contexte tenant
   * @param _input Données d'entrée validées
   */
  async execute(
    _ctx: unknown,
    _input: SendInvoiceInput,
  ): Promise<SendInvoiceResult> {
    throw new Error('Not implemented: send-invoice');
  }
}
