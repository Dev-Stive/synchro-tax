import { describe, expect, it, vi } from 'vitest';

import type {
  TenantContext,
  TenantContextRunner,
  TenantQuery,
} from '../../../database/tenant-context';
import { SessionsRepository } from './sessions.repository';
import type { SessionRow } from './sessions.repository';

function makeSession(): SessionRow {
  return {
    id: 'session-id',
    ipAddress: null,
    userAgent: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    lastSeenAt: new Date('2026-01-01T00:00:00.000Z'),
    expiresAt: new Date('2026-01-02T00:00:00.000Z'),
    revokedAt: null,
    revocationReason: null,
    deviceId: null,
    organizationId: null,
    taxCountryCode: 'CM',
  };
}

describe('SessionsRepository', () => {
  it('carries forward the most recently active session tax scope', async () => {
    const query = vi
      .fn()
      .mockResolvedValue({ rows: [makeSession()], rowCount: 1 });
    const runner = {
      run: vi.fn(
        async (
          _ctx: TenantContext,
          callback: (query: TenantQuery) => Promise<SessionRow>,
        ) => callback({ query: query as unknown as TenantQuery['query'] }),
      ),
    } as unknown as TenantContextRunner;
    const repository = new SessionsRepository(runner);

    await repository.create(
      { userId: 'user-id', organizationIds: [] },
      {
        userId: 'user-id',
        tokenHash: 'token-hash',
        ipAddress: null,
        userAgent: null,
        deviceId: null,
        organizationId: null,
        expiresAt: new Date('2026-01-02T00:00:00.000Z'),
      },
    );

    const [sql, params] = query.mock.calls[0] ?? [];
    expect(sql).toContain('tax_country_code');
    expect(sql).toContain(
      'ORDER BY previous.last_seen_at DESC, previous.created_at DESC',
    );
    expect(params?.[0]).toBe('user-id');
  });
});
