/**
 * Rôle : Module NestJS de la feature tax. Importe DatabaseModule, CommonModule et expose les providers/controllers de toutes les tables de la feature. N'exporte que ce qui est réellement consommé par un autre module.
 *
 * Dépend de :
 *   - apps/api/src/features/tax/tax.permissions.ts
 *   - apps/api/src/database/database.module.ts
 *   - apps/api/src/common/common.module.ts
 *
 * Ressources DB touchées : tax_regimes, organization_regime_assignments, tax_obligation_types, tax_rule_sets, tax_rules, tax_rule_test_cases, organization_obligations, tax_calculations, tax_calculation_entries
 *
 * À implémenter :
 *   - @Module({...}) export class TaxModule
 *
 * À respecter :
 *   - N'exporter que ce qui est consommé par un autre module.
 *   - Feature module importé par AppModule (via AppModule.imports).
 *
 * Migrations d'origine : 0005_tax_reference, 0007_tax_declarations
 */
import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { CommonModule } from '../../common/common.module';
import { OrganizationObligationsController } from './organization-obligations/organization-obligations.controller';
import { OrganizationObligationsRepository } from './organization-obligations/organization-obligations.repository';
import { OrganizationObligationsService } from './organization-obligations/organization-obligations.service';
import { OrganizationRegimeAssignmentsController } from './organization-regime-assignments/organization-regime-assignments.controller';
import { OrganizationRegimeAssignmentsRepository } from './organization-regime-assignments/organization-regime-assignments.repository';
import { OrganizationRegimeAssignmentsService } from './organization-regime-assignments/organization-regime-assignments.service';
import { TaxCalculationsController } from './tax-calculations/tax-calculations.controller';
import { TaxCalculationsRepository } from './tax-calculations/tax-calculations.repository';
import { TaxCalculationsService } from './tax-calculations/tax-calculations.service';
import { TaxCalculationEntriesController } from './tax-calculation-entries/tax-calculation-entries.controller';
import { TaxCalculationEntriesRepository } from './tax-calculation-entries/tax-calculation-entries.repository';
import { TaxCalculationEntriesService } from './tax-calculation-entries/tax-calculation-entries.service';
import { TaxRegimesController } from './tax-regimes/tax-regimes.controller';
import { TaxRegimesRepository } from './tax-regimes/tax-regimes.repository';
import { TaxRegimesService } from './tax-regimes/tax-regimes.service';
import { TaxObligationTypesController } from './tax-obligation-types/tax-obligation-types.controller';
import { TaxObligationTypesRepository } from './tax-obligation-types/tax-obligation-types.repository';
import { TaxObligationTypesService } from './tax-obligation-types/tax-obligation-types.service';
import { TaxRuleSetsController } from './tax-rule-sets/tax-rule-sets.controller';
import { TaxRuleSetsRepository } from './tax-rule-sets/tax-rule-sets.repository';
import { TaxRuleSetsService } from './tax-rule-sets/tax-rule-sets.service';
import { TaxRulesController } from './tax-rules/tax-rules.controller';
import { TaxRulesRepository } from './tax-rules/tax-rules.repository';
import { TaxRulesService } from './tax-rules/tax-rules.service';
import { TaxRuleTestCasesController } from './tax-rule-test-cases/tax-rule-test-cases.controller';
import { TaxRuleTestCasesRepository } from './tax-rule-test-cases/tax-rule-test-cases.repository';
import { TaxRuleTestCasesService } from './tax-rule-test-cases/tax-rule-test-cases.service';
import { ListObligationsUseCase } from './use-cases/list-obligations.use-case';
import { AssignRegimeUseCase } from './use-cases/assign-regime.use-case';

/** Module Tax — providers/controllers à déclarer. */
@Module({
  imports: [DatabaseModule, CommonModule],
  providers: [
    OrganizationObligationsRepository,
    OrganizationObligationsService,
    OrganizationRegimeAssignmentsRepository,
    OrganizationRegimeAssignmentsService,
    TaxCalculationsRepository,
    TaxCalculationsService,
    TaxCalculationEntriesRepository,
    TaxCalculationEntriesService,
    TaxRegimesRepository,
    TaxRegimesService,
    TaxObligationTypesRepository,
    TaxObligationTypesService,
    TaxRuleSetsRepository,
    TaxRuleSetsService,
    TaxRulesRepository,
    TaxRulesService,
    TaxRuleTestCasesRepository,
    TaxRuleTestCasesService,
    ListObligationsUseCase,
    AssignRegimeUseCase,
  ],
  controllers: [
    OrganizationObligationsController,
    OrganizationRegimeAssignmentsController,
    TaxCalculationsController,
    TaxCalculationEntriesController,
    TaxRegimesController,
    TaxObligationTypesController,
    TaxRuleSetsController,
    TaxRulesController,
    TaxRuleTestCasesController,
  ],
  exports: [],
})
export class TaxModule {}
