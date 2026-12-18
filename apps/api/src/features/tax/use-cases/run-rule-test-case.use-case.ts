/**
 * Rôle : exécuter ponctuellement un scénario enregistré contre la formule
 * actuelle de sa règle fiscale.
 *
 * Le workflow lit le scénario, la règle et le jeu de règles, puis transmet
 * une seule entrée au moteur fiscal signé. Il est strictement en lecture
 * seule : aucun résultat n'est persisté et aucun statut de publication n'est
 * modifié. La comparaison de montants suit le même arrondi monétaire que le
 * workflow complet de publication.
 *
 * Dépend de `RuleTestCasesRepository`, `RulesRepository`,
 * `RuleSetsRepository` et `TaxEngineClient`.
 *
 * Ressources DB lues : `tax_rule_test_cases`, `tax_rules`, `tax_rule_sets`.
 * Service distant appelé : FastAPI `tax-engine`, route
 * `POST /v1/run-test-cases`.
 */
import {
  BadGatewayException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { TaxEngineClient } from '../tax-engine.client';
import { RuleSetsRepository } from '../rule-sets/rule-sets.repository';
import { RulesRepository } from '../rules/rules.repository';
import { RuleTestCasesRepository } from '../rule-test-cases/rule-test-cases.repository';
import type { RunRuleTestCaseResponse } from '../rule-test-cases/rule-test-cases.dto';
import { getExpectedTaxAmountEntry } from '../rule-test-cases/expected-tax-amount';

/** Orchestrateur d'un seul test de scénario sans mutation de catalogue. */
@Injectable()
export class RunRuleTestCaseUseCase {
  /**
   * @param testCases Dépôt du scénario et de son rattachement à la règle.
   * @param rules Dépôt de la formule actuellement enregistrée.
   * @param ruleSets Dépôt de la version utilisée pour l'évaluation.
   * @param taxEngine Client signé vers l'évaluateur stateless.
   */
  constructor(
    private readonly testCases: RuleTestCasesRepository,
    private readonly rules: RulesRepository,
    private readonly ruleSets: RuleSetsRepository,
    private readonly taxEngine: TaxEngineClient,
  ) {}

  /**
   * Évalue le montant attendu d'un scénario persistant.
   *
   * @param ctx Contexte authentifié et identifiant de corrélation HTTP.
   * @param testCaseId UUID du scénario à tester.
   * @returns Résultat déterministe, comparaison monétaire et explication.
   * @throws NotFoundException si le scénario, sa règle ou son jeu manque.
   * @throws UnprocessableEntityException si l'attendu stocké ne contient
   *   pas un montant décimal exploitable par le moteur.
   * @throws Les erreurs réseau/contrat de `TaxEngineClient` sont propagées.
   */
  async execute(
    ctx: RequestContext,
    testCaseId: string,
  ): Promise<RunRuleTestCaseResponse> {
    const testCase = await this.testCases.findById(ctx, testCaseId);
    if (!testCase) throw this.notFound('Scénario introuvable.');

    const rule = await this.rules.findById(ctx, testCase.ruleId);
    if (!rule || rule.ruleSetId !== testCase.ruleSetId) {
      throw this.notFound('Règle du scénario introuvable.');
    }

    const ruleSet = await this.ruleSets.findById(ctx, testCase.ruleSetId);
    if (!ruleSet) throw this.notFound('Jeu de règles du scénario introuvable.');

    const expectedAmount = testCase.isErrorTest
      ? null
      : getExpectedTaxAmountEntry(testCase.expected);
    if (!testCase.isErrorTest && expectedAmount === null) {
      throw new UnprocessableEntityException({
        type: 'https://guc.cm/errors/tax-rule-test-case-expected-amount-invalid',
        title: 'Montant attendu invalide',
        status: 422,
        detail:
          'Le scénario doit contenir un montant décimal sous tax_amount, total_amount, amount, total_ttc, employee_amount, employer_amount ou acompte.',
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
        detail:
          'Un scénario d’erreur doit définir un code d’erreur attendu valide.',
        code: 'tax_rule_test_cases.expected_error_invalid',
      });
    }

    const expected = { ...testCase.expected };
    if (expectedAmount) {
      expected.amount = expectedAmount.amount;
      expected._primaryAmountKey = expectedAmount.key;
    }
    const calculator = await this.rules.getTaxEngineCalculatorContext(
      ctx,
      rule,
      ruleSet.countryCode,
    );

    const result = await this.taxEngine.runTestCases(
      {
        ruleVersion: ruleSet.version,
        formula: rule.formula,
        ...(calculator ? { calculator } : {}),
        testCases: [
          {
            name: testCase.name,
            inputs: testCase.inputs,
            isErrorTest: testCase.isErrorTest,
            expected,
          },
        ],
      },
      ctx.correlationId,
    );
    const caseResult = result.results[0];
    if (!caseResult) {
      throw new BadGatewayException({
        type: 'https://guc.cm/errors/tax-engine-result-missing',
        title: 'Résultat de test manquant',
        detail:
          'Le moteur n’a retourné aucun résultat pour le scénario demandé.',
        code: 'tax_engine.result_missing',
      });
    }

    return {
      testCaseId: testCase.id,
      ruleId: rule.id,
      ruleSetId: ruleSet.id,
      ruleVersion: result.ruleVersion,
      name: caseResult.name,
      passed: caseResult.passed,
      expectedAmount: caseResult.expectedAmount ?? null,
      actualAmount: caseResult.actualAmount ?? null,
      expectedError: caseResult.expectedError ?? null,
      actualError: caseResult.actualError ?? null,
      isErrorTest: testCase.isErrorTest,
      actualOutputs: caseResult.actualOutputs,
      explanation: caseResult.explanation,
    };
  }

  private notFound(detail: string): NotFoundException {
    return new NotFoundException({
      type: 'https://guc.cm/errors/tax-rule-test-case-not-found',
      title: 'Scénario de test introuvable',
      status: 404,
      detail,
      code: 'tax_rule_test_cases.not_found',
    });
  }
}
