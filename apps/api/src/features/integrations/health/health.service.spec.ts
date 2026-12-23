/**
 * Unit tests for application rules in the read-only health service.
 *
 * Repository calls are spied so these tests need neither PostgreSQL nor a
 * running integration provider.
 */
import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { TenantContextRunner } from '../../../database/tenant-context';
import { ListIntegrationHealthQuerySchema } from './health.dto';
import {
  IntegrationHealthRepository,
  type IntegrationHealthRecord,
} from './health.repository';
import { IntegrationHealthService } from './health.service';

/** Platform-authenticated context passed unchanged to the repository. */
const context: RequestContext = {
  userId: '4a7e4f29-70bf-4f70-ae40-b600a63c6177',
  organizationIds: [],
  organizationId: null,
  permissions: new Set(['platform.manage_integrations']),
  user: null,
  sessionId: 'b6f4a1f7-8b2f-4bfe-bcc9-720fd186910b',
  membershipId: null,
  correlationId: 'a43b1d5e-7e56-4ba7-9c2e-79f8bd523456',
  rateLimitPolicy: null,
};

/** Representative non-secret repository projection. */
const healthRecord: IntegrationHealthRecord = {
  capabilityId: '469e5527-99b3-4fea-88a0-368a83d00d80',
  capabilityCode: 'payment.collect',
  state: 'open',
  consecutiveFailures: 5,
  lastSuccessAt: '2026-10-12T10:00:00.000Z',
  lastFailureAt: '2026-10-12T10:14:00.000Z',
  lastErrorCode: 'provider_timeout',
  openedAt: '2026-10-12T10:14:00.000Z',
  nextProbeAt: '2026-10-12T10:15:00.000Z',
  updatedAt: '2026-10-12T10:14:00.000Z',
  connectionId: '1d2b04c7-8fa9-4be3-a2d5-0d8c88ea118a',
  connectionCode: 'notchpay-production',
  connectionEnvironment: 'production',
  providerId: 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb',
  providerCode: 'notchpay',
  capabilityMode: 'live',
  capabilityEnabled: true,
};

/** Constructs the real service with a runner that is never invoked. */
function createService() {
  const runner = Object.create(
    TenantContextRunner.prototype,
  ) as TenantContextRunner;
  const repository = new IntegrationHealthRepository(runner);
  return {
    repository,
    service: new IntegrationHealthService(repository),
  };
}

describe('IntegrationHealthService', () => {
  /** Maps repository pages to the documented response envelope. */
  it('maps health records and preserves the continuation cursor', async () => {
    const { repository, service } = createService();
    const query = ListIntegrationHealthQuerySchema.parse({
      state: 'open',
      limit: '1',
    });
    const list = vi
      .spyOn(repository, 'list')
      .mockResolvedValue({ rows: [healthRecord], nextCursor: 'next-page' });

    await expect(service.list(context, query)).resolves.toEqual({
      items: [healthRecord],
      nextCursor: 'next-page',
    });
    expect(list).toHaveBeenCalledWith(context, query);
  });

  /** Uses capability UUID as the health-record identity. */
  it('loads one persisted circuit record by capability id', async () => {
    const { repository, service } = createService();
    const find = vi
      .spyOn(repository, 'findByCapabilityId')
      .mockResolvedValue(healthRecord);

    await expect(
      service.findByCapabilityId(context, healthRecord.capabilityId),
    ).resolves.toEqual(healthRecord);
    expect(find).toHaveBeenCalledWith(context, healthRecord.capabilityId);
  });

  /** Does not synthesize an unobserved circuit as a closed health record. */
  it('returns 404 when no health outcome has been persisted', async () => {
    const { repository, service } = createService();
    vi.spyOn(repository, 'findByCapabilityId').mockResolvedValue(null);

    await expect(
      service.findByCapabilityId(context, healthRecord.capabilityId),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
