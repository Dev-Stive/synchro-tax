/**
 * Tests for plan controller delegation and platform permission metadata.
 */
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { PERMISSION_METADATA_KEY } from '../../../common/decorators/require-permission.decorator';
import { PlatformRoleGuard } from '../../../common/guards/platform-role.guard';
import { TenantContextRunner } from '../../../database/tenant-context';
import { INTEGRATIONS_PERMISSIONS } from '../integrations.permissions';
import {
  CreatePlanSchema,
  ListPlansQuerySchema,
  UpdatePlanSchema,
} from './plans.dto';
import { PlansRepository, type PlanRow } from './plans.repository';
import { PlansController } from './plans.controller';
import { PlansService } from './plans.service';

const context: RequestContext = {
  userId: 'user-id',
  organizationIds: [],
  organizationId: null,
  permissions: new Set([INTEGRATIONS_PERMISSIONS.PLATFORM_MANAGE]),
  user: null,
  sessionId: 'session-id',
  membershipId: null,
  correlationId: 'correlation-id',
  rateLimitPolicy: null,
};

const plan: PlanRow = {
  id: 'b6f4a1f7-8b2f-4bfe-bcc9-720fd186910b',
  providerId: '4a7e4f29-70bf-4f70-ae40-b600a63c6177',
  code: 'standard-monthly',
  name: 'Standard monthly',
  description: null,
  priceAmount: '12500.00',
  priceCurrency: 'XAF',
  billingInterval: 'monthly',
  trialDays: 14,
  includedCapabilities: ['payment.collect'],
  isActive: true,
  sortOrder: 10,
  createdAt: '2026-09-10T08:30:00.000000Z',
};

function createController() {
  const runner = Object.create(
    TenantContextRunner.prototype,
  ) as TenantContextRunner;
  const repository = new PlansRepository(runner);
  const service = new PlansService(repository);
  return { controller: new PlansController(service), service };
}

describe('PlansController', () => {
  it('passes context and list filters through to the service', async () => {
    const { controller, service } = createController();
    const query = ListPlansQuerySchema.parse({ providerId: plan.providerId });
    const page = { items: [plan], nextCursor: null };
    const list = vi.spyOn(service, 'list').mockResolvedValue(page);

    await expect(controller.list(context, query)).resolves.toBe(page);
    expect(list).toHaveBeenCalledWith(context, query);
  });

  it('delegates provider-scoped reads and mutations with both identifiers', async () => {
    const { controller, service } = createController();
    const detail = vi.spyOn(service, 'findForProvider').mockResolvedValue(plan);
    const createDto = CreatePlanSchema.parse({
      code: plan.code,
      name: plan.name,
      priceCurrency: plan.priceCurrency,
      billingInterval: plan.billingInterval,
    });
    const updateDto = UpdatePlanSchema.parse({ isActive: false });
    const create = vi.spyOn(service, 'create').mockResolvedValue(plan);
    const update = vi.spyOn(service, 'update').mockResolvedValue(plan);
    const remove = vi.spyOn(service, 'delete').mockResolvedValue(undefined);

    await controller.findForProvider(context, plan.providerId, plan.id);
    await controller.create(context, plan.providerId, createDto);
    await controller.update(context, plan.providerId, plan.id, updateDto);
    await controller.delete(context, plan.providerId, plan.id);

    expect(detail).toHaveBeenCalledWith(context, plan.providerId, plan.id);
    expect(create).toHaveBeenCalledWith(context, plan.providerId, createDto);
    expect(update).toHaveBeenCalledWith(
      context,
      plan.providerId,
      plan.id,
      updateDto,
    );
    expect(remove).toHaveBeenCalledWith(context, plan.providerId, plan.id);
  });

  it('declares the platform role guard and seeded permission', () => {
    const reflector = new Reflector();
    const permissions = reflector.get(PERMISSION_METADATA_KEY, PlansController);
    const guards = Reflect.getMetadata('__guards__', PlansController) as
      unknown[] | undefined;

    expect(permissions).toContain(INTEGRATIONS_PERMISSIONS.PLATFORM_MANAGE);
    expect(guards).toContain(PlatformRoleGuard);
  });
});
