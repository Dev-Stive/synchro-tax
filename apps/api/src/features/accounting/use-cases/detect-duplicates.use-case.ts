/**
 * Rôle : Cas d'usage `detect-duplicates` de la feature accounting. Une transaction unique ; erreurs DB traduites ; audit de l'action. Expose execute(ctx, input) qui orchestre le dépôt + les services.
 *
 * Dépend de :
 *   - apps/api/src/features/accounting/accounting.module.ts
 *
 * Ressources DB touchées : accounting_categories, accounting_periods, accounting_entries, business_parties, catalog_items, document_sequences
 *
 * À implémenter :
 *   - async execute(ctx: TenantContext, input: Detect-duplicatesInput): Promise<Detect-duplicatesResult
 *
 * À respecter :
 *   - Idempotence si l'action peut être rejouée (création, transmission).
 *   - Ne jamais faire confiance à l'input client pour un identifiant.
 *   - Toute transition de statut valide state_transitions en base.
 *
 * Migrations d'origine : 0001_foundation, 0004_accounting, 0018_commerce_payroll
 */
import { Injectable } from '@nestjs/common';

export interface DetectDuplicatesInput {
  // TODO: champs d'entrée
}

export interface DetectDuplicatesResult {
  // TODO: champs de sortie
}

/** Cas d'usage `detect-duplicates` — transaction unique, audit. */
@Injectable()
export class DetectDuplicatesUseCase {
  /**
   * Exécute le cas d'usage.
   *
   * @param _ctx Contexte tenant
   * @param _input Données d'entrée validées
   */
  async execute(
    _ctx: unknown,
    _input: DetectDuplicatesInput,
  ): Promise<DetectDuplicatesResult> {
    throw new Error('Not implemented: detect-duplicates');
  }
}
