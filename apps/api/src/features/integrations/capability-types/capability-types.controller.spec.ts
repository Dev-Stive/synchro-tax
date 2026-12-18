import { GUARDS_METADATA } from '@nestjs/common/constants';
import { describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { PERMISSION_METADATA_KEY } from '../../../common/decorators/require-permission.decorator';
import { PlatformRoleGuard } from '../../../common/guards/platform-role.guard';
import { CapabilityTypesController } from './capability-types.controller';

function makeCtx(): RequestContext {
  return {
    userId: '22222222-2222-4222-8222-222222222222',
    organizationId: null,
    organizationIds: [],
    permissions: new Set(['platform.manage_integrations']),
    user: null,
    sessionId: 'session-uuid',
    membershipId: null,
    correlationId: 'corr-uuid',
    rateLimitPolicy: null,
  };
}

describe('CapabilityTypesController', () => {
  it('requires a platform role and the seeded permission on both endpoints', () => {
    expect(
      Reflect.getMetadata(GUARDS_METADATA, CapabilityTypesController),
    ).toContain(PlatformRoleGuard);
    expect(
      Reflect.getMetadata(
        PERMISSION_METADATA_KEY,
        Object.getOwnPropertyDescriptor(
          CapabilityTypesController.prototype,
          'list',
        )?.value,
      ),
    ).toEqual(['platform.manage_integrations']);
    expect(
      Reflect.getMetadata(
        PERMISSION_METADATA_KEY,
        Object.getOwnPropertyDescriptor(
          CapabilityTypesController.prototype,
          'findByCode',
        )?.value,
      ),
    ).toEqual(['platform.manage_integrations']);
  });

  it('passes the authenticated context to list and detail services', async () => {
    const service = {
      list: vi.fn().mockResolvedValue({ items: [], nextCursor: null }),
      findByCode: vi.fn().mockResolvedValue({
        code: 'payment.collect',
        category: 'payment',
        description: 'Encaisser un paiement',
      }),
    };
    const controller = new CapabilityTypesController(service as never);
    const query = { limit: 50 };
    const ctx = makeCtx();

    await expect(controller.list(ctx, query)).resolves.toEqual({
      items: [],
      nextCursor: null,
    });
    await expect(
      controller.findByCode(ctx, 'payment.collect'),
    ).resolves.toMatchObject({ code: 'payment.collect' });
    expect(service.list.mock.calls).toEqual([[ctx, query]]);
    expect(service.findByCode.mock.calls).toEqual([[ctx, 'payment.collect']]);
  });
});
