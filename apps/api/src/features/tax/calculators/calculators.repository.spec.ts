import { describe, expect, it, vi } from 'vitest';

import { decodeCursor, encodeCursor } from '../../../common/pagination/cursor';
import type { TenantContext } from '../../../database/tenant-context';
import { TaxCalculatorsRepository } from './calculators.repository';
import type { TaxCalculatorCatalogRow } from './calculators.repository';

const context: TenantContext = {
  userId: 'user-id',
  organizationIds: ['organization-id'],
};

function createHarness() {
  const repository = new TaxCalculatorsRepository({} as never);
  const query = vi.fn().mockResolvedValue([]);
  (repository as unknown as { query: typeof query }).query = query;
  return { repository, query };
}

describe('TaxCalculatorsRepository', () => {
  it('uses the last returned row as the next-page cursor', async () => {
    const first = {
      id: '11111111-1111-4111-8111-111111111111',
      code: 'corporate_tax',
      name: 'Corporate tax',
      description: null,
      kind: 'percentage' as const,
      config: {},
      rulesCount: 1,
      createdAt: new Date('2026-01-01T00:00:00.123Z'),
      cursorTimestamp: '2026-01-01 00:00:00.123456+00',
      total: 2,
    };
    const second = {
      ...first,
      id: '22222222-2222-4222-8222-222222222222',
    };
    const { repository, query } = createHarness();
    query.mockResolvedValue([first, second]);

    const page = await repository.list(context, { limit: 1 });

    expect(page.rows).toEqual([first]);
    expect(page.total).toBe(2);
    expect(decodeCursor(page.nextCursor ?? '').createdAt).toBe(
      first.cursorTimestamp,
    );
    expect(query.mock.calls[0]?.[1]).toContain(
      'ORDER BY created_at DESC, id DESC',
    );
    expect(query.mock.calls[0]?.[2]).toEqual([2]);
  });

  it('applies filters before the keyset cursor and returns no next cursor at the end', async () => {
    const { repository, query } = createHarness();
    const row: TaxCalculatorCatalogRow & {
      id: string;
      cursorTimestamp: string;
      total: number;
    } = {
      id: '11111111-1111-4111-8111-111111111111',
      code: 'corporate_tax',
      name: 'Corporate tax',
      description: null,
      kind: 'percentage',
      config: {},
      rulesCount: 1,
      createdAt: new Date('2026-01-01T00:00:00.123Z'),
      cursorTimestamp: '2026-01-01 00:00:00.123456+00',
      total: 1,
    };
    query.mockResolvedValue([row]);

    const page = await repository.list(context, {
      limit: 1,
      kind: 'percentage',
      cursor: encodeCursor({ createdAt: row.cursorTimestamp, id: row.id }),
    });

    expect(query.mock.calls[0]?.[1]).toContain('WHERE c.kind = $1');
    expect(query.mock.calls[0]?.[1]).toContain('(created_at, id) < ($2, $3)');
    expect(query.mock.calls[0]?.[1]).toContain('LIMIT $4');
    expect(query.mock.calls[0]?.[2]).toEqual([
      'percentage',
      row.cursorTimestamp,
      row.id,
      2,
    ]);
    expect(page.nextCursor).toBeNull();
  });
});
