/**
 * Tests for plan parent/currency checks, scoped lookup, and CRUD orchestration.
 */
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { TenantContextRunner } from '../../../database/tenant-context';
import {
  CreatePlanSchema,
  ListPlansQuerySchema,
  UpdatePlanSchema,
} from './plans.dto';
import { PlansRepository, type PlanRow } from './plans.repository';
import { PlansService } from './plans.service';

const context: RequestContext = {
  userId: 'user-id',
  organizationIds: [],
  organizationId: null,
  permissions: new Set(['platform.manage_integrations']),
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

function createService() {
  const runner = Object.create(
    TenantContextRunner.prototype,
  ) as TenantContextRunner;
  const repository = new PlansRepository(runner);
  return { repository, service: new PlansService(repository) };
}

describe('PlansService', () => {
  it('adapts repository pages to the public items envelope', async () => {
    const { repository, service } = createService();
    const query = ListPlansQuerySchema.parse({ limit: '10' });
    const list = vi
      .spyOn(repository, 'list')
      .mockResolvedValue({ rows: [plan], nextCursor: 'next' });

    await expect(service.list(context, query)).resolves.toEqual({
      items: [plan],
      nextCursor: 'next',
    });
    expect(list).toHaveBeenCalledWith(context, query);
  });

  it('returns 404 for a missing provider and validates currency and capability references', async () => {
    const { repository, service } = createService();
    const providerExists = vi
      .spyOn(repository, 'providerExists')
      .mockResolvedValue(false);
    const create = vi.spyOn(repository, 'create');
    const dto = CreatePlanSchema.parse({
      code: plan.code,
      name: plan.name,
      priceCurrency: plan.priceCurrency,
      billingInterval: plan.billingInterval,
      includedCapabilities: plan.includedCapabilities,
    });

    await expect(
      service.create(context, plan.providerId, dto),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(create).not.toHaveBeenCalled();

    providerExists.mockResolvedValue(true);
    const currencyExists = vi
      .spyOn(repository, 'currencyExists')
      .mockResolvedValue(false);
    await expect(
      service.create(context, plan.providerId, dto),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(create).not.toHaveBeenCalled();

    currencyExists.mockResolvedValue(true);
    vi.spyOn(repository, 'capabilityCodesExist').mockResolvedValue(false);
    await expect(
      service.create(context, plan.providerId, dto),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(create).not.toHaveBeenCalled();
  });

  it('scopes detail, update, and delete to the provider and propagates FK conflicts', async () => {
    const { repository, service } = createService();
    const find = vi
      .spyOn(repository, 'findForProvider')
      .mockResolvedValue(plan);
    const patch = UpdatePlanSchema.parse({ isActive: false });
    const update = vi.spyOn(repository, 'update').mockResolvedValue({
      ...plan,
      isActive: false,
    });

    await expect(
      service.update(context, plan.providerId, plan.id, patch),
    ).resolves.toMatchObject({ isActive: false });
    expect(find).toHaveBeenCalledWith(context, plan.providerId, plan.id);
    expect(update).toHaveBeenCalledWith(
      context,
      plan.providerId,
      plan.id,
      patch,
    );

    const conflict = new Error('safe conflict');
    vi.spyOn(repository, 'delete').mockRejectedValue(conflict);
    await expect(
      service.delete(context, plan.providerId, plan.id),
    ).rejects.toBe(conflict);
  });
});
