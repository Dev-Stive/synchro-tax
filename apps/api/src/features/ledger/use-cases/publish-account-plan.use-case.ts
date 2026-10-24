/**
 * Rôle : Cas d'usage `publish-account-plan` de la feature ledger. Une transaction unique ; erreurs DB traduites ; audit de l'action. Expose execute(ctx, input) qui orchestre le dépôt + les services.
 *
 * Dépend de :
 *   - apps/api/src/features/ledger/ledger.module.ts
 *
 * Ressources DB touchées : account_plans, ledger_accounts, accounting_category_accounts, journals, journal_entries, journal_lines
 *
 * À implémenter :
 *   - async execute(ctx: TenantContext, input: Publish-account-planInput): Promise<Publish-account-planResult
 *
 * À respecter :
 *   - Idempotence si l'action peut être rejouée (création, transmission).
 *   - Ne jamais faire confiance à l'input client pour un identifiant.
 *   - Toute transition de statut valide state_transitions en base.
 *
 * Migrations d'origine : 0017_treasury_ledger
 */
import { Injectable } from '@nestjs/common';

export interface PublishAccountPlanInput {
  // TODO: champs d'entrée
}

export interface PublishAccountPlanResult {
  // TODO: champs de sortie
}

/** Cas d'usage `publish-account-plan` — transaction unique, audit. */
@Injectable()
export class PublishAccountPlanUseCase {
  /**
   * Exécute le cas d'usage.
   *
   * @param _ctx Contexte tenant
   * @param _input Données d'entrée validées
   */
  async execute(
    _ctx: unknown,
    _input: PublishAccountPlanInput,
  ): Promise<PublishAccountPlanResult> {
    throw new Error('Not implemented: publish-account-plan');
  }
}
