/**
 * Rôle : Cas d'usage `apply-credit-note` de la feature invoicing. Une transaction unique ; erreurs DB traduites ; audit de l'action. Expose execute(ctx, input) qui orchestre le dépôt + les services.
 *
 * Dépend de :
 *   - apps/api/src/features/invoicing/invoicing.module.ts
 *
 * Ressources DB touchées : invoices, invoice_lines, invoice_payments, invoice_deliveries, customer_advances, advance_applications, credit_note_applications
 *
 * À implémenter :
 *   - async execute(ctx: TenantContext, input: Apply-credit-noteInput): Promise<Apply-credit-noteResult
 *
 * À respecter :
 *   - Idempotence si l'action peut être rejouée (création, transmission).
 *   - Ne jamais faire confiance à l'input client pour un identifiant.
 *   - Toute transition de statut valide state_transitions en base.
 *
 * Migrations d'origine : 0006_invoicing, 0008_payments_links, 0018_commerce_payroll, 0019_channels_security
 */
import { Injectable } from '@nestjs/common';

export interface ApplyCreditNoteInput {
  // TODO: champs d'entrée
}

export interface ApplyCreditNoteResult {
  // TODO: champs de sortie
}

/** Cas d'usage `apply-credit-note` — transaction unique, audit. */
@Injectable()
export class ApplyCreditNoteUseCase {
  /**
   * Exécute le cas d'usage.
   *
   * @param _ctx Contexte tenant
   * @param _input Données d'entrée validées
   */
  async execute(
    _ctx: unknown,
    _input: ApplyCreditNoteInput,
  ): Promise<ApplyCreditNoteResult> {
    throw new Error('Not implemented: apply-credit-note');
  }
}
