/**
 * Rôle : Cas d'usage `close-period` de la feature accounting. Une transaction unique ; erreurs DB traduites ; audit de l'action. Expose execute(ctx, input) qui orchestre le dépôt + les services.
 *
 * Dépend de :
 *   - apps/api/src/features/accounting/accounting.module.ts
 *
 * Ressources DB touchées : accounting_categories, accounting_periods, accounting_entries, business_parties, catalog_items, document_sequences
 *
 * À implémenter :
 *   - async execute(ctx: TenantContext, input: Close-periodInput): Promise<Close-periodResult
 *
 * À respecter :
 *   - Idempotence si l'action peut être rejouée (création, transmission).
 *   - Ne jamais faire confiance à l'input client pour un identifiant.
 *   - Toute transition de statut valide state_transitions en base.
 *
 * Migrations d'origine : 0001_foundation, 0004_accounting, 0018_commerce_payroll
 */
import { Injectable } from '@nestjs/common';

export interface ClosePeriodInput {
  // TODO: champs d'entrée
}

export interface ClosePeriodResult {
  // TODO: champs de sortie
}

/** Cas d'usage `close-period` — transaction unique, audit. */
@Injectable()
export class ClosePeriodUseCase {
  /**
   * Exécute le cas d'usage.
   *
   * @param _ctx Contexte tenant
   * @param _input Données d'entrée validées
   */
  async execute(
    _ctx: unknown,
    _input: ClosePeriodInput,
  ): Promise<ClosePeriodResult> {
    throw new Error('Not implemented: close-period');
  }
}
