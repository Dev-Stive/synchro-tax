/**
 * Rôle : Cas d'usage `reverse-journal-entry` de la feature ledger. Une transaction unique ; erreurs DB traduites ; audit de l'action. Expose execute(ctx, input) qui orchestre le dépôt + les services.
 *
 * Dépend de :
 *   - apps/api/src/features/ledger/ledger.module.ts
 *
 * Ressources DB touchées : account_plans, ledger_accounts, accounting_category_accounts, journals, journal_entries, journal_lines
 *
 * À implémenter :
 *   - async execute(ctx: TenantContext, input: Reverse-journal-entryInput): Promise<Reverse-journal-entryResult
 *
 * À respecter :
 *   - Idempotence si l'action peut être rejouée (création, transmission).
 *   - Ne jamais faire confiance à l'input client pour un identifiant.
 *   - Toute transition de statut valide state_transitions en base.
 *
 * Migrations d'origine : 0017_treasury_ledger
 */
import { Injectable } from '@nestjs/common';

export interface ReverseJournalEntryInput {
  // TODO: champs d'entrée
}

export interface ReverseJournalEntryResult {
  // TODO: champs de sortie
}

/** Cas d'usage `reverse-journal-entry` — transaction unique, audit. */
@Injectable()
export class ReverseJournalEntryUseCase {
  /**
   * Exécute le cas d'usage.
   *
   * @param _ctx Contexte tenant
   * @param _input Données d'entrée validées
   */
  async execute(
    _ctx: unknown,
    _input: ReverseJournalEntryInput,
  ): Promise<ReverseJournalEntryResult> {
    throw new Error('Not implemented: reverse-journal-entry');
  }
}
