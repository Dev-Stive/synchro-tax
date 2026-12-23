/**
 * Contract tests for the platform integration health controller.
 *
 * Handlers and decorator metadata are tested directly; no HTTP server,
 * database, or external integration is required.
 */
import 'reflect-metadata';

import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { PERMISSION_METADATA_KEY } from '../../../common/decorators/require-permission.decorator';
import { PlatformRoleGuard } from '../../../common/guards/platform-role.guard';
import { TenantContextRunner } from '../../../database/tenant-context';
import { INTEGRATIONS_PERMISSIONS } from '../integrations.permissions';
import {
  ListIntegrationHealthQuerySchema,
  type IntegrationHealthResponse,
} from './health.dto';
import { IntegrationHealthRepository } from './health.repository';
import { IntegrationHealthController } from './health.controller';
import { IntegrationHealthService } from './health.service';

/** Platform-authenticated context installed by the global guards. */
const context: RequestContext = {
  userId: '4a7e4f29-70bf-4f70-ae40-b600a63c6177',
  organizationIds: [],
  organizationId: null,
  permissions: new Set([INTEGRATIONS_PERMISSIONS.PLATFORM_MANAGE]),
  user: null,
  sessionId: 'b6f4a1f7-8b2f-4bfe-bcc9-720fd186910b',
  membershipId: null,
  correlationId: 'a43b1d5e-7e56-4ba7-9c2e-79f8bd523456',
  rateLimitPolicy: null,
};

/** Representative public response for a persisted circuit record. */
const health: IntegrationHealthResponse = {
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

/** Constructs a controller with real service and repository instances. */
function createController() {
  const runner = Object.create(
    TenantContextRunner.prototype,
  ) as TenantContextRunner;
  const repository = new IntegrationHealthRepository(runner);
  const service = new IntegrationHealthService(repository);
  return { controller: new IntegrationHealthController(service), service };
}

describe('IntegrationHealthController', () => {
  /** Sends authenticated context and already validated list query to service. */
  it('passes list context and validated filters to the service', async () => {
    const { controller, service } = createController();
    const query = ListIntegrationHealthQuerySchema.parse({
      limit: '25',
      state: 'open',
      providerId: health.providerId,
    });
    const page = { items: [health], nextCursor: null };
    const list = vi.spyOn(service, 'list').mockResolvedValue(page);

    await expect(controller.list(context, query)).resolves.toBe(page);
    expect(list).toHaveBeenCalledWith(context, query);
  });

  /** Delegates detail lookup by capability UUID. */
  it('delegates detail lookup with authenticated context and capability id', async () => {
    const { controller, service } = createController();
    const find = vi
      .spyOn(service, 'findByCapabilityId')
      .mockResolvedValue(health);

    await expect(
      controller.findByCapabilityId(context, health.capabilityId),
    ).resolves.toBe(health);
    expect(find).toHaveBeenCalledWith(context, health.capabilityId);
  });

  /** Restricts both health endpoints to the platform role and permission. */
  it('declares platform role and integration management permission', () => {
    const reflector = new Reflector();
    const listPermission = reflector.get(
      PERMISSION_METADATA_KEY,
      Object.getOwnPropertyDescriptor(
        IntegrationHealthController.prototype,
        'list',
      )?.value,
    );
    const detailPermission = reflector.get(
      PERMISSION_METADATA_KEY,
      Object.getOwnPropertyDescriptor(
        IntegrationHealthController.prototype,
        'findByCapabilityId',
      )?.value,
    );
    const guards = Reflect.getMetadata(
      '__guards__',
      IntegrationHealthController,
    ) as unknown[] | undefined;

    expect(listPermission).toContain(INTEGRATIONS_PERMISSIONS.PLATFORM_MANAGE);
    expect(detailPermission).toContain(
      INTEGRATIONS_PERMISSIONS.PLATFORM_MANAGE,
    );
    expect(guards).toContain(PlatformRoleGuard);
  });
});
