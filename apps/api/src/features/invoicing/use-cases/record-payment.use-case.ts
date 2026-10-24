/**
 * Rôle : Cas d'usage `record-payment` de la feature invoicing. Une transaction unique ; erreurs DB traduites ; audit de l'action. Expose execute(ctx, input) qui orchestre le dépôt + les services.
 *
 * Dépend de :
 *   - apps/api/src/features/invoicing/invoicing.module.ts
 *
 * Ressources DB touchées : invoices, invoice_lines, invoice_payments, invoice_deliveries, customer_advances, advance_applications, credit_note_applications
 *
 * À implémenter :
 *   - async execute(ctx: TenantContext, input: Record-paymentInput): Promise<Record-paymentResult
 *
 * À respecter :
 *   - Idempotence si l'action peut être rejouée (création, transmission).
 *   - Ne jamais faire confiance à l'input client pour un identifiant.
 *   - Toute transition de statut valide state_transitions en base.
 *
 * Migrations d'origine : 0006_invoicing, 0008_payments_links, 0018_commerce_payroll, 0019_channels_security
 */
import { Injectable } from '@nestjs/common';

export interface RecordPaymentInput {
  // TODO: champs d'entrée
}

export interface RecordPaymentResult {
  // TODO: champs de sortie
}

/** Cas d'usage `record-payment` — transaction unique, audit. */
@Injectable()
export class RecordPaymentUseCase {
  /**
   * Exécute le cas d'usage.
   *
   * @param _ctx Contexte tenant
   * @param _input Données d'entrée validées
   */
  async execute(
    _ctx: unknown,
    _input: RecordPaymentInput,
  ): Promise<RecordPaymentResult> {
    throw new Error('Not implemented: record-payment');
  }
}
