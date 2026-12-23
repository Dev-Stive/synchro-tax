/**
 * Exécute tous les scénarios persistés d'une règle fiscale.
 *
 * Cette orchestration est distincte de l'exécution ponctuelle `runTestCase`;
 * elle charge la règle et le jeu une fois, puis envoie des lots bornés à
 * tax-engine afin de préserver les limites du moteur.
 */
import {
  BadGatewayException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { RuleSetsRepository } from '../rule-sets/rule-sets.repository';
import { RulesRepository } from '../rules/rules.repository';
import {
  RuleTestCasesRepository,
  type RuleTestCaseRow,
} from '../rule-test-cases/rule-test-cases.repository';
import type {
  RunRuleTestCaseResponse,
  RunRuleTestCasesResponse,
} from '../rule-test-cases/rule-test-cases.dto';
import { getExpectedTaxAmountEntry } from '../rule-test-cases/expected-tax-amount';
import { TaxEngineClient } from '../tax-engine.client';

@Injectable()
export class RunRuleTestCasesUseCase {
  constructor(
    private readonly testCases: RuleTestCasesRepository,
    private readonly rules: RulesRepository,
    private readonly ruleSets: RuleSetsRepository,
    private readonly taxEngine: TaxEngineClient,
  ) {}

  async execute(
    ctx: RequestContext,
    ruleId: string,
  ): Promise<RunRuleTestCasesResponse> {
    const rule = await this.rules.findById(ctx, ruleId);
    if (!rule) throw this.notFound('Règle fiscale introuvable.');

    const ruleSet = await this.ruleSets.findById(ctx, rule.ruleSetId);
    if (!ruleSet) throw this.notFound('Jeu de règles introuvable.');

    const cases = await this.testCases.listForRule(ctx, ruleId);
    if (cases.length === 0) {
      throw new UnprocessableEntityException({
        type: 'https://guc.cm/errors/tax-rule-test-cases-empty',
        title: 'Aucun scénario à exécuter',
        status: 422,
        detail: 'Ajoutez au moins un scénario avant de lancer les tests.',
        code: 'tax_rule_test_cases.empty',
      });
    }

    const calculator = await this.rules.getTaxEngineCalculatorContext(
      ctx,
      rule,
      ruleSet.countryCode,
    );
    const results: RunRuleTestCaseResponse[] = [];
    let ruleVersion: number | undefined;

    for (let offset = 0; offset < cases.length; offset += 100) {
      const batch = cases.slice(offset, offset + 100);
      const result = await this.taxEngine.runTestCases(
        {
          ruleVersion: ruleSet.version,
          formula: rule.formula,
          ...(calculator ? { calculator } : {}),
          testCases: batch.map((testCase) => this.toEngineTestCase(testCase)),
        },
        ctx.correlationId,
      );
      if (result.results.length !== batch.length) {
        throw new BadGatewayException({
          type: 'https://guc.cm/errors/tax-engine-result-count-mismatch',
          title: 'Résultats de test incomplets',
          detail:
            'Le moteur n’a pas retourné un résultat pour chaque scénario demandé.',
          code: 'tax_engine.result_count_mismatch',
        });
      }
      if (ruleVersion !== undefined && result.ruleVersion !== ruleVersion) {
        throw new BadGatewayException({
          type: 'https://guc.cm/errors/tax-engine-version-mismatch',
          title: 'Version de formule incohérente',
          detail:
            'Les lots de scénarios n’ont pas été évalués avec la même version.',
          code: 'tax_engine.version_mismatch',
        });
      }
      ruleVersion = result.ruleVersion;
      for (const [index, caseResult] of result.results.entries()) {
        const testCase = batch[index];
        if (!testCase) continue;
        results.push({
          testCaseId: testCase.id,
          ruleId: rule.id,
          ruleSetId: ruleSet.id,
          ruleVersion: result.ruleVersion,
          name: caseResult.name,
          isErrorTest: testCase.isErrorTest,
          passed: caseResult.passed,
          expectedAmount: caseResult.expectedAmount ?? null,
          actualAmount: caseResult.actualAmount ?? null,
          expectedError: caseResult.expectedError ?? null,
          actualError: caseResult.actualError ?? null,
          actualOutputs: caseResult.actualOutputs,
          explanation: caseResult.explanation,
        });
      }
    }

    if (ruleVersion === undefined) {
      throw new BadGatewayException({
        type: 'https://guc.cm/errors/tax-engine-result-missing',
        title: 'Résultat de test manquant',
        detail: 'Le moteur n’a retourné aucun lot de résultats.',
        code: 'tax_engine.result_missing',
      });
    }
    return {
      ruleId: rule.id,
      ruleSetId: ruleSet.id,
      ruleVersion,
      total: results.length,
      passed: results.filter((item) => item.passed).length,
      results,
    };
  }

  private toEngineTestCase(testCase: RuleTestCaseRow) {
    const expectedAmount = testCase.isErrorTest
      ? null
      : getExpectedTaxAmountEntry(testCase.expected);
    if (!testCase.isErrorTest && expectedAmount === null) {
      throw new UnprocessableEntityException({
        type: 'https://guc.cm/errors/tax-rule-test-case-expected-amount-invalid',
        title: 'Montant attendu invalide',
        status: 422,
        detail: `Le scénario « ${testCase.name} » doit définir un montant décimal attendu.`,
        code: 'tax_rule_test_cases.expected_amount_invalid',
      });
    }
    if (
      testCase.isErrorTest &&
      (typeof testCase.expected.error !== 'string' ||
        !/^[A-Z][A-Z0-9_]{0,79}$/.test(testCase.expected.error))
    ) {
      throw new UnprocessableEntityException({
        type: 'https://guc.cm/errors/tax-rule-test-case-expected-error-invalid',
        title: 'Code d’erreur attendu invalide',
        status: 422,
        detail: `Le scénario « ${testCase.name} » doit définir un code d’erreur attendu valide.`,
        code: 'tax_rule_test_cases.expected_error_invalid',
      });
    }
    const expected = { ...testCase.expected };
    if (expectedAmount) {
      expected.amount = expectedAmount.amount;
      expected._primaryAmountKey = expectedAmount.key;
    }
    return {
      name: testCase.name,
      inputs: testCase.inputs,
      isErrorTest: testCase.isErrorTest,
      expected,
    };
  }

  private notFound(detail: string): NotFoundException {
    return new NotFoundException({
      type: 'https://guc.cm/errors/tax-rule-not-found',
      title: 'Règle fiscale introuvable',
      status: 404,
      detail,
      code: 'tax_rules.not_found',
    });
  }
}
