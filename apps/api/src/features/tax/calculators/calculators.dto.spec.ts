import { describe, expect, it } from 'vitest';

import { ListTaxCalculatorsQuerySchema } from './calculators.dto';

describe('ListTaxCalculatorsQuerySchema', () => {
  it('coerces the URL limit parameter to a number', () => {
    expect(ListTaxCalculatorsQuerySchema.parse({ limit: '50' })).toEqual({
      limit: 50,
    });
  });
});
