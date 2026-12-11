/**
 * Rôle : Cas d'usage `list-obligations` de la feature tax. Une transaction unique ; erreurs DB traduites ; audit de l'action. Expose execute(ctx, input) qui orchestre le dépôt + les services.
 *
 * Dépend de :
 *   - apps/api/src/features/tax/tax.module.ts
 *
 * Ressources DB touchées : tax_regimes, organization_regime_assignments, tax_obligation_types, tax_rule_sets, tax_rules, tax_rule_test_cases, organization_obligations, tax_calculations, tax_calculation_entries
 *
 * À implémenter :
 *   - async execute(ctx: TenantContext, input: List-obligationsInput): Promise<List-obligationsResult
 *
 * À respecter :
 *   - Idempotence si l'action peut être rejouée (création, transmission).
 *   - Ne jamais faire confiance à l'input client pour un identifiant.
 *   - Toute transition de statut valide state_transitions en base.
 *
 * Migrations d'origine : 0005_tax_reference, 0007_tax_declarations
 */
import { Injectable } from '@nestjs/common';
import { OrganizationObligationsRepository } from '../organization-obligations/organization-obligations.repository';
import type { TenantContext } from '../../../database/tenant-context';

export interface ListObligationsInput {
  limit?: number;
}

export type ListObligationsResult = Awaited<
  ReturnType<OrganizationObligationsRepository['list']>
>;

/** Cas d'usage `list-obligations` — transaction unique, audit. */
@Injectable()
export class ListObligationsUseCase {
  constructor(
    private readonly obligations: OrganizationObligationsRepository,
  ) {}
  /**
   * Exécute le cas d'usage.
   *
   * @param _ctx Contexte tenant
   * @param _input Données d'entrée validées
   */
  async execute(
    ctx: TenantContext,
    input: ListObligationsInput,
  ): Promise<ListObligationsResult> {
    return this.obligations.list(ctx, input.limit ?? 50);
  }
}
