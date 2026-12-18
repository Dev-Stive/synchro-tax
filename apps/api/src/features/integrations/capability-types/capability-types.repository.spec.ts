import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { TenantContext } from '../../../database/tenant-context';
import { CapabilityTypesRepository } from './capability-types.repository';
import type { CapabilityTypeRow } from './capability-types.repository';

const ctx: TenantContext = {
  userId: 'platform-admin',
  organizationIds: [],
};

function createHarness() {
  const repository = new CapabilityTypesRepository({} as never);
  const query = vi.fn().mockResolvedValue([]);
  const queryOne = vi.fn().mockResolvedValue(null);
  (repository as unknown as { query: typeof query }).query = query;
  (repository as unknown as { queryOne: typeof queryOne }).queryOne = queryOne;
  return { repository, query, queryOne };
}

const makeRow = (code: string): CapabilityTypeRow => ({
  code,
  category: code.split('.')[0] ?? '',
  description: `Description for ${code}`,
});

describe('CapabilityTypesRepository', () => {
  let harness: ReturnType<typeof createHarness>;

  beforeEach(() => {
    harness = createHarness();
  });

  it('looks up by the text primary key and selects only public columns', async () => {
    const row = makeRow('payment.collect');
    harness.queryOne.mockResolvedValue(row);

    await expect(harness.repository.findByCode(ctx, row.code)).resolves.toEqual(
      row,
    );

    const [, sql, params] = harness.queryOne.mock.calls[0]!;
    expect(sql).toContain('FROM integration_capability_types');
    expect(sql).toContain('WHERE code = $1');
    expect(sql).not.toContain('SELECT *');
    expect(params).toEqual([row.code]);
  });

  it('applies category, escaped search, code cursor, and bounded keyset pagination', async () => {
    const first = makeRow('payment.collect');
    const hasMore = makeRow('payment.status');
    harness.query.mockResolvedValue([first, hasMore]);

    const result = await harness.repository.list(ctx, {
      limit: 1,
      category: 'payment',
      q: 'collect_%',
      cursor: 'fx.rates.fetch',
    });

    expect(result).toEqual({
      rows: [first],
      nextCursor: first.code,
    });
    const [, sql, params] = harness.query.mock.calls[0]!;
    expect(sql).toContain('category = $1');
    expect(sql).toContain('code ILIKE $2 ESCAPE');
    expect(sql).toContain('code > $3');
    expect(sql).toContain('ORDER BY code ASC');
    expect(sql).toContain('LIMIT $4');
    expect(params).toEqual(['payment', '%collect\\_\\%%', 'fx.rates.fetch', 2]);
  });

  it('returns no cursor when the last page has no extra row', async () => {
    harness.query.mockResolvedValue([makeRow('payment.collect')]);

    const result = await harness.repository.list(ctx, {
      limit: 2,
    });

    expect(result.nextCursor).toBeNull();
    expect(result.rows).toHaveLength(1);
  });
});
