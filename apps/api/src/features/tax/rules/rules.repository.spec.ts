import { describe, expect, it, vi } from 'vitest';

import { decodeCursor } from '../../../common/pagination/cursor';
import type { TenantContext } from '../../../database/tenant-context';
import { RulesRepository } from './rules.repository';
import type { RuleRow } from './rules.repository';

const context: TenantContext = {
  userId: 'user-id',
  organizationIds: ['organization-id'],
};

function createHarness() {
  const repository = new RulesRepository({} as never);
  const query = vi.fn().mockResolvedValue([]);
  (repository as unknown as { query: typeof query }).query = query;
  return { repository, query };
}

describe('RulesRepository', () => {
  it('passes the standard rate through to the tax engine context', async () => {
    const { repository, query } = createHarness();
    const calculator = {
      code: 'corporate_tax' as const,
      config: {},
      standardRate: '0.33',
      minimumAmount: null,
      minimumRate: '0.022',
      minimumBase: 'turnover',
      atRate: null,
      reducedRate: '0.275',
      reducedRateCondition: { field: 'turnover', op: '<', value: 3000000000 },
      exemptionRules: null,
    };

    const engineContext = await repository.getTaxEngineCalculatorContext(
      context,
      {
        id: 'rule-id',
        ruleSetId: 'rule-set-id',
        obligationTypeId: 'obligation-type-id',
        obligationCode: 'corporate_tax',
        obligationLabel: 'Corporate income tax',
        applicability: {},
        formula: { type: 'percentage', base: 'taxable_profit' },
        calculator,
        dueDateRule: {},
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      },
      'CM',
    );

    expect(engineContext?.standardRate).toBe('0.33');
    expect(query).not.toHaveBeenCalled();
  });

  it('loads Cameroon CNPS sector risk groups into the tax-engine context', async () => {
    const { repository, query } = createHarness();
    query.mockResolvedValue([
      { sectorCode: 'agriculture', riskGroup: 'A', atRate: '0.0175' },
      { sectorCode: 'commerce', riskGroup: 'A', atRate: '0.0175' },
    ]);

    const engineContext = await repository.getTaxEngineCalculatorContext(
      context,
      {
        id: 'rule-id',
        ruleSetId: 'rule-set-id',
        obligationTypeId: 'obligation-type-id',
        obligationCode: 'social_security',
        obligationLabel: 'Social security',
        applicability: {},
        formula: { type: 'composite_social' },
        calculator: {
          code: 'social_contribution',
          config: {},
          standardRate: null,
          minimumAmount: null,
          minimumRate: null,
          minimumBase: null,
          atRate: null,
          reducedRate: null,
          reducedRateCondition: null,
          exemptionRules: null,
        },
        dueDateRule: {},
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      },
      'CM',
    );

    expect(engineContext?.sectorRiskGroups).toEqual({
      agriculture: { riskGroup: 'A', atRate: '0.0175' },
      commerce: { riskGroup: 'A', atRate: '0.0175' },
    });
    expect(query).toHaveBeenCalledWith(
      context,
      expect.stringContaining('FROM cnps_sector_risk_groups'),
      ['CM'],
    );
  });

  it('returns all 36 rules over two pages with a precise cursor', async () => {
    const { repository, query } = createHarness();
    const records = Array.from({ length: 36 }, (_, index): RuleRow => {
      const idSuffix = (36 - index).toString(16).padStart(12, '0');
      return {
        id: `11111111-1111-4111-8111-${idSuffix}`,
        ruleSetId: 'rule-set-id',
        obligationTypeId: 'obligation-type-id',
        obligationCode: 'vat_return',
        obligationLabel: 'VAT return',
        applicability: {},
        formula: {},
        calculator: null,
        dueDateRule: {},
        createdAt: new Date('2026-01-01T00:00:00.123Z'),
        cursorTimestamp: '2026-01-01 00:00:00.123456+00',
      };
    });
    query
      .mockResolvedValueOnce(records.slice(0, 26))
      .mockResolvedValueOnce(records.slice(25));

    const firstPage = await repository.list(context, { limit: 25 });

    expect(firstPage.rows).toHaveLength(25);
    expect(firstPage.nextCursor).not.toBeNull();
    expect(query.mock.calls[0]?.[1]).toContain(
      'r.created_at::text AS "cursorTimestamp"',
    );
    expect(decodeCursor(firstPage.nextCursor ?? '').createdAt).toBe(
      records[24]?.cursorTimestamp,
    );

    const secondPage = await repository.list(context, {
      limit: 25,
      cursor: firstPage.nextCursor ?? undefined,
    });

    expect(query.mock.calls[1]?.[1]).toContain(
      '(r.created_at, r.id) < ($1, $2)',
    );
    expect(query.mock.calls[1]?.[2]).toEqual([
      records[24]?.cursorTimestamp,
      records[24]?.id,
      26,
    ]);
    expect(secondPage.rows).toHaveLength(11);
    expect(secondPage.nextCursor).toBeNull();
    expect(
      new Set([...firstPage.rows, ...secondPage.rows].map((row) => row.id))
        .size,
    ).toBe(36);
  });

  it('applies country, obligation, calculator, and parent-status filters', async () => {
    const { repository, query } = createHarness();

    await repository.list(context, {
      limit: 25,
      countryCode: 'CM',
      obligationTypeId: '11111111-1111-4111-8111-111111111111',
      calculatorCode: 'corporate_tax',
      ruleSetStatus: 'validated',
    });

    expect(query).toHaveBeenCalledOnce();
    expect(query.mock.calls[0]?.[1]).toContain(
      'JOIN tax_rule_sets rs ON rs.id = r.rule_set_id',
    );
    expect(query.mock.calls[0]?.[1]).toContain('r.obligation_type_id = $1');
    expect(query.mock.calls[0]?.[1]).toContain('rs.country_code = $2');
    expect(query.mock.calls[0]?.[1]).toContain('c.code = $3');
    expect(query.mock.calls[0]?.[1]).toContain('rs.status = $4');
    expect(query.mock.calls[0]?.[2]).toEqual([
      '11111111-1111-4111-8111-111111111111',
      'CM',
      'corporate_tax',
      'validated',
      26,
    ]);
  });

  it('resolves known legacy calculators for rule reads but not engine rule loading', async () => {
    const { repository, query } = createHarness();

    await repository.list(context, { limit: 25 });

    const listSql = query.mock.calls[0]?.[1] as string;
    expect(listSql).toContain("r.formula->>'type' = 'composite_social'");
    expect(listSql).toContain("THEN 'social_contribution'");
    expect(listSql).toContain("THEN 'progressive_with_fixed'");
    expect(listSql).toContain("THEN 'progressive_standard'");

    await repository.listForRuleSet(context, 'rule-set-id');

    const engineSql = query.mock.calls[1]?.[1] as string;
    expect(engineSql).toContain(
      'LEFT JOIN tax_calculators c ON c.id = r.calculator_id',
    );
    expect(engineSql).not.toContain("r.formula->>'type' = 'composite_social'");
  });
});
