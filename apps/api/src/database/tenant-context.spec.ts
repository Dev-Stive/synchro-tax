import { describe, expect, it, vi } from 'vitest';

import { TenantContextRunner } from './tenant-context';

describe('TenantContextRunner', () => {
  it('serializes organization IDs as the CSV consumed by app_organization_ids()', async () => {
    const client = {
      query: vi.fn().mockResolvedValue({ rows: [], rowCount: null }),
      on: vi.fn(),
      off: vi.fn(),
      release: vi.fn(),
    };
    const pool = { connect: vi.fn().mockResolvedValue(client) };
    const runner = new TenantContextRunner(pool as never, {} as never);

    await runner.run(
      {
        userId: null,
        organizationIds: [
          '00000000-0000-0000-0000-000000000000',
          '11111111-1111-1111-1111-111111111111',
        ],
      },
      async () => 'ok',
    );

    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining("set_config('app.user_id', $1, true)"),
      [
        '',
        '00000000-0000-0000-0000-000000000000,11111111-1111-1111-1111-111111111111',
      ],
    );
    expect(client.off).toHaveBeenCalledWith('error', expect.any(Function));
    expect(client.release).toHaveBeenCalledOnce();
  });
});
