import { describe, expect, it } from 'vitest';

import {
  CreateCnpsSectorRiskGroupSchema,
  UpdateCnpsSectorRiskGroupSchema,
} from './cnps-sector-risk-groups.dto';

describe('CNPS sector-risk-group DTO schemas', () => {
  it('accepts supported CNPS rates and risk groups', () => {
    expect(
      CreateCnpsSectorRiskGroupSchema.safeParse({
        sectorCode: 'commerce',
        sectorLabel: 'Commerce de gros et de détail',
        riskGroup: 'A',
        atRate: '0.0175',
      }).success,
    ).toBe(true);
  });

  it('rejects unsupported rates, malformed sector codes, and empty updates', () => {
    expect(
      CreateCnpsSectorRiskGroupSchema.safeParse({
        sectorCode: 'Commerce',
        sectorLabel: 'Commerce',
        riskGroup: 'A',
        atRate: '0.03',
      }).success,
    ).toBe(false);
    expect(UpdateCnpsSectorRiskGroupSchema.safeParse({}).success).toBe(false);
  });
});
