import { describe, expect, it, vi } from 'vitest';

import type {
  TenantContext,
  TenantContextRunner,
  TenantQuery,
} from '../../../database/tenant-context';
import { PlatformTaxScopeRepository } from './tax-scope.repository';

describe('PlatformTaxScopeRepository', () => {
  it('marks a country scope change as the latest session activity', async () => {
    const query = vi.fn().mockResolvedValue({
      rows: [{ countryCode: 'CM' }],
      rowCount: 1,
    });
    const runner = {
      run: vi.fn(
        async (
          _ctx: TenantContext,
          callback: (
            query: TenantQuery,
          ) => Promise<{ countryCode: string | null } | null>,
        ) => callback({ query: query as unknown as TenantQuery['query'] }),
      ),
    } as unknown as TenantContextRunner;
    const repository = new PlatformTaxScopeRepository(runner);

    await repository.setCurrentCountry(
      { userId: 'user-id', organizationIds: [] },
      'user-id',
      'session-id',
      'CM',
    );

    expect(query.mock.calls[0]?.[0]).toContain('last_seen_at = now()');
  });
});
