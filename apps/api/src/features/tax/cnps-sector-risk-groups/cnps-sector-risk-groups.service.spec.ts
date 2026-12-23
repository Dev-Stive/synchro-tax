import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type { CnpsSectorRiskGroupRow } from './cnps-sector-risk-groups.repository';
import { CnpsSectorRiskGroupsService } from './cnps-sector-risk-groups.service';

const ctx: RequestContext = {
  userId: 'platform-user',
  organizationIds: [],
  organizationId: null,
  permissions: new Set(['platform.validate_rules']),
  user: null,
  sessionId: 'session-id',
  membershipId: null,
  correlationId: 'correlation-id',
  rateLimitPolicy: null,
  taxCountryCode: 'CM',
};

const row: CnpsSectorRiskGroupRow = {
  id: '11111111-1111-4111-8111-111111111111',
  countryCode: 'CM',
  sectorCode: 'commerce',
  sectorLabel: 'Commerce de gros et de détail',
  riskGroup: 'A',
  atRate: '0.0175',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
};

describe('CnpsSectorRiskGroupsService', () => {
  const repository = {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  };
  const service = new CnpsSectorRiskGroupsService(repository as never);

  beforeEach(() => vi.resetAllMocks());

  it('maps database records and serializes their creation timestamp', async () => {
    repository.list.mockResolvedValue([row]);

    await expect(service.list(ctx)).resolves.toEqual({
      items: [
        {
          ...row,
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    });
  });

  it('rejects operations outside the active Cameroon scope before querying data', async () => {
    await expect(
      service.list({ ...ctx, taxCountryCode: 'TD' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.list).not.toHaveBeenCalled();
  });

  it('returns a not-found response for a record outside the active country', async () => {
    repository.update.mockResolvedValue(null);

    await expect(
      service.update(ctx, 'other-country-sector', { sectorLabel: 'Updated' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
