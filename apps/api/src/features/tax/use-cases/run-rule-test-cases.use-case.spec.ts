import {
  BadGatewayException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { RuleSetsRepository } from '../rule-sets/rule-sets.repository';
import { RulesRepository } from '../rules/rules.repository';
import { RuleTestCasesRepository } from '../rule-test-cases/rule-test-cases.repository';
import { TaxEngineClient } from '../tax-engine.client';
import { RunRuleTestCasesUseCase } from './run-rule-test-cases.use-case';

const ctx = {
  userId: '00000000-0000-4000-8000-000000000001',
  correlationId: '00000000-0000-4000-8000-000000000003',
} as RequestContext;

const rule = {
  id: '00000000-0000-4000-8000-000000000010',
  ruleSetId: '00000000-0000-4000-8000-000000000020',
  formula: { type: 'rate_on_base', base: 'income', rate_percent: '2' },
};
const ruleSet = {
  id: rule.ruleSetId,
  version: 3,
  countryCode: 'CM',
};
const cases = [
  {
    id: '00000000-0000-4000-8000-000000000030',
    ruleId: rule.id,
    ruleSetId: ruleSet.id,
    name: 'montant positif',
    inputs: { income: '100' },
    expected: { amount: '2.00' },
    isErrorTest: false,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
  },
  {
    id: '00000000-0000-4000-8000-000000000031',
    ruleId: rule.id,
    ruleSetId: ruleSet.id,
    name: 'secteur inconnu',
    inputs: { income: '100' },
    expected: { error: 'UNKNOWN_SECTOR' },
    isErrorTest: true,
    createdAt: new Date('2026-01-02T00:00:00.000Z'),
  },
];

describe('RunRuleTestCasesUseCase', () => {
  const testCases = { listForRule: vi.fn() };
  const rules = {
    findById: vi.fn(),
    getTaxEngineCalculatorContext: vi.fn(),
  };
  const ruleSets = { findById: vi.fn() };
  const taxEngine = { runTestCases: vi.fn() };
  const useCase = new RunRuleTestCasesUseCase(
    testCases as unknown as RuleTestCasesRepository,
    rules as unknown as RulesRepository,
    ruleSets as unknown as RuleSetsRepository,
    taxEngine as unknown as TaxEngineClient,
  );

  beforeEach(() => {
    vi.resetAllMocks();
    rules.findById.mockResolvedValue(rule);
    rules.getTaxEngineCalculatorContext.mockResolvedValue(undefined);
    ruleSets.findById.mockResolvedValue(ruleSet);
    testCases.listForRule.mockResolvedValue(cases);
    taxEngine.runTestCases.mockResolvedValue({
      ruleVersion: ruleSet.version,
      total: 2,
      passed: 2,
      results: [
        {
          name: cases[0].name,
          passed: true,
          expectedAmount: '2.00',
          actualAmount: '2.00',
          expectedError: null,
          actualError: null,
          actualOutputs: { amount: '2.00' },
          explanation: [],
        },
        {
          name: cases[1].name,
          passed: true,
          expectedAmount: null,
          actualAmount: null,
          expectedError: 'UNKNOWN_SECTOR',
          actualError: 'UNKNOWN_SECTOR',
          actualOutputs: {},
          explanation: [],
        },
      ],
    });
  });

  it('executes normal and expected-error cases in one engine request', async () => {
    await expect(useCase.execute(ctx, rule.id)).resolves.toMatchObject({
      ruleId: rule.id,
      ruleSetId: ruleSet.id,
      ruleVersion: ruleSet.version,
      total: 2,
      passed: 2,
      results: [
        { testCaseId: cases[0].id, isErrorTest: false, passed: true },
        { testCaseId: cases[1].id, isErrorTest: true, passed: true },
      ],
    });
    expect(taxEngine.runTestCases).toHaveBeenCalledOnce();
    expect(taxEngine.runTestCases).toHaveBeenCalledWith(
      {
        ruleVersion: ruleSet.version,
        formula: rule.formula,
        testCases: [
          {
            name: cases[0].name,
            inputs: cases[0].inputs,
            isErrorTest: false,
            expected: {
              amount: '2.00',
              _primaryAmountKey: 'amount',
            },
          },
          {
            name: cases[1].name,
            inputs: cases[1].inputs,
            isErrorTest: true,
            expected: cases[1].expected,
          },
        ],
      },
      ctx.correlationId,
    );
  });

  it('rejects empty scenario sets and malformed expected codes before calling the engine', async () => {
    testCases.listForRule.mockResolvedValue([]);
    await expect(useCase.execute(ctx, rule.id)).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );

    testCases.listForRule.mockResolvedValue([
      { ...cases[1], expected: { error: 'invalid' } },
    ]);
    await expect(useCase.execute(ctx, rule.id)).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    expect(taxEngine.runTestCases).not.toHaveBeenCalled();
  });

  it('rejects an incomplete engine response instead of reporting partial success', async () => {
    taxEngine.runTestCases.mockResolvedValue({
      ruleVersion: ruleSet.version,
      total: 1,
      passed: 1,
      results: [],
    });
    await expect(useCase.execute(ctx, rule.id)).rejects.toBeInstanceOf(
      BadGatewayException,
    );
  });

  it('splits more than 100 scenarios into engine-compatible batches', async () => {
    const scenarios = Array.from({ length: 101 }, (_, index) => ({
      ...cases[0],
      id: `scenario-${index}`,
      name: `scenario ${index}`,
    }));
    testCases.listForRule.mockResolvedValue(scenarios);
    const batchResponse = (batch: typeof scenarios) => ({
      ruleVersion: ruleSet.version,
      total: batch.length,
      passed: batch.length,
      results: batch.map((testCase) => ({
        name: testCase.name,
        passed: true,
        expectedAmount: '2.00',
        actualAmount: '2.00',
        actualOutputs: { amount: '2.00' },
        explanation: [],
      })),
    });
    taxEngine.runTestCases
      .mockResolvedValueOnce(batchResponse(scenarios.slice(0, 100)))
      .mockResolvedValueOnce(batchResponse(scenarios.slice(100)));

    const result = await useCase.execute(ctx, rule.id);

    expect(taxEngine.runTestCases).toHaveBeenCalledTimes(2);
    expect(taxEngine.runTestCases.mock.calls[0]?.[0].testCases).toHaveLength(
      100,
    );
    expect(taxEngine.runTestCases.mock.calls[1]?.[0].testCases).toHaveLength(1);
    expect(result).toMatchObject({ total: 101, passed: 101 });
  });
});
