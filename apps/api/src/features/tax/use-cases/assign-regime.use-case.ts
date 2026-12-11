/**
 * Rôle : Cas d'usage `assign-regime` de la feature tax. Une transaction unique ; erreurs DB traduites ; audit de l'action. Expose execute(ctx, input) qui orchestre le dépôt + les services.
 *
 * Dépend de :
 *   - apps/api/src/features/tax/tax.module.ts
 *
 * Ressources DB touchées : tax_regimes, organization_regime_assignments, tax_obligation_types, tax_rule_sets, tax_rules, tax_rule_test_cases, organization_obligations, tax_calculations, tax_calculation_entries
 *
 * À implémenter :
 *   - async execute(ctx: TenantContext, input: Assign-regimeInput): Promise<Assign-regimeResult
 *
 * À respecter :
 *   - Idempotence si l'action peut être rejouée (création, transmission).
 *   - Ne jamais faire confiance à l'input client pour un identifiant.
 *   - Toute transition de statut valide state_transitions en base.
 *
 * Migrations d'origine : 0005_tax_reference, 0007_tax_declarations
 */
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrganizationRegimeAssignmentsRepository } from '../organization-regime-assignments/organization-regime-assignments.repository';
import type { TenantContext } from '../../../database/tenant-context';

export interface AssignRegimeInput {
  organizationId: string;
  regimeId: string;
  validFrom: string;
  validThrough: string | null;
  source: 'declared_by_user' | 'determined_by_rules' | 'official_confirmation';
}

export type AssignRegimeResult = NonNullable<
  Awaited<ReturnType<OrganizationRegimeAssignmentsRepository['assign']>>
>;

/** Cas d'usage `assign-regime` — transaction unique, audit. */
@Injectable()
export class AssignRegimeUseCase {
  constructor(
    private readonly assignments: OrganizationRegimeAssignmentsRepository,
  ) {}
  /**
   * Exécute le cas d'usage.
   *
   * @param _ctx Contexte tenant
   * @param _input Données d'entrée validées
   */
  async execute(
    ctx: TenantContext,
    input: AssignRegimeInput,
  ): Promise<AssignRegimeResult> {
    const validDate = (value: string) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
      const parsed = new Date(`${value}T00:00:00Z`);
      return (
        !Number.isNaN(parsed.valueOf()) &&
        parsed.toISOString().slice(0, 10) === value
      );
    };
    if (
      !validDate(input.validFrom) ||
      (input.validThrough !== null && !validDate(input.validThrough)) ||
      (input.validThrough !== null && input.validThrough < input.validFrom)
    ) {
      throw new BadRequestException();
    }
    const row = await this.assignments.assign(ctx, input.organizationId, input);
    if (!row) throw new NotFoundException();
    return row;
  }
}
