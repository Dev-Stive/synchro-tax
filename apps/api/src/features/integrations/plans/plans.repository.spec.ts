/**
 * Tests for prepared SQL, explicit projections, keyset pagination, and FK-safe deletion.
 */
import { BadRequestException, ConflictException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import { encodeCursor } from '../../../common/pagination/cursor';
import type {
  TenantContext,
  TenantQuery,
} from '../../../database/tenant-context';
import { TenantContextRunner } from '../../../database/tenant-context';
import { CreatePlanSchema } from './plans.dto';
import type { PlanRow } from './plans.repository';
import { PlansRepository } from './plans.repository';

const context: TenantContext = { userId: 'user-id', organizationIds: [] };

function createRepository(
  initialRows: PlanRow[] = [],
  initialRowCount = initialRows.length,
) {
  let rows = initialRows;
  let rowCount = initialRowCount;
  let failure: unknown;
  const query = vi.fn(async (_sql: string, _params?: unknown[]) => {
    if (failure) throw failure;
    return { rows, rowCount };
  });
  const runner = {
    run: async (
      _ctx: TenantContext,
      operation: (transaction: TenantQuery) => Promise<unknown>,
    ) => operation({ query } as unknown as TenantQuery),
  } as unknown as TenantContextRunner;
  return {
    repository: new PlansRepository(runner),
    query,
    setRows(value: PlanRow[]) {
      rows = value;
      rowCount = value.length;
    },
    setFailure(value: unknown) {
      failure = value;
    },
  };
}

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

describe('PlansRepository', () => {
  it('uses explicit projections and bound identifiers for scoped plan detail', async () => {
    const harness = createRepository([plan]);

    await expect(
      harness.repository.findForProvider(context, plan.providerId, plan.id),
    ).resolves.toBe(plan);
    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain('FROM integration_plans');
    expect(sql).not.toContain('SELECT *');
    expect(params).toEqual([plan.providerId, plan.id]);
  });

  it('checks included capability references with a prepared array parameter', async () => {
    const harness = createRepository([{ code: 'payment.collect' } as PlanRow]);

    await expect(
      harness.repository.capabilityCodesExist(context, ['payment.collect']),
    ).resolves.toBe(true);
    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain('FROM integration_capability_types');
    expect(sql).toContain('code = ANY($1::text[])');
    expect(params).toEqual([['payment.collect']]);
  });

  it('filters by provider and uses the created-at/ID keyset with prepared values', async () => {
    const next = { ...plan, id: 'f145b72a-08e1-4de5-964d-313be5b57ac0' };
    const harness = createRepository([plan, next]);
    const cursor = encodeCursor({ createdAt: plan.createdAt, id: plan.id });

    const result = await harness.repository.list(context, {
      providerId: plan.providerId,
      cursor,
      limit: 1,
    });

    expect(result.rows).toEqual([plan]);
    expect(result.nextCursor).toBeTruthy();
    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain('provider_id = $1');
    expect(sql).toContain('(created_at, id) < ($2, $3)');
    expect(sql).toContain('ORDER BY created_at DESC, id DESC');
    expect(params).toEqual([plan.providerId, plan.createdAt, plan.id, 2]);
  });

  it('inserts exact decimal amounts through prepared values and explicit RETURNING columns', async () => {
    const harness = createRepository([plan]);
    const dto = CreatePlanSchema.parse({
      code: plan.code,
      name: plan.name,
      priceAmount: plan.priceAmount,
      priceCurrency: plan.priceCurrency,
      billingInterval: plan.billingInterval,
      trialDays: plan.trialDays,
      includedCapabilities: plan.includedCapabilities,
      isActive: plan.isActive,
      sortOrder: plan.sortOrder,
    });

    await expect(
      harness.repository.create(context, plan.providerId, dto),
    ).resolves.toBe(plan);
    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain('INSERT INTO integration_plans');
    expect(sql).toContain('RETURNING');
    expect(sql).not.toContain('SELECT *');
    expect(sql).not.toContain(plan.priceAmount);
    expect(params).toContain(plan.priceAmount);
  });

  it('maps duplicate codes and subscription FK dependencies to safe errors', async () => {
    const duplicate = createRepository();
    duplicate.setFailure(
      Object.assign(new Error('private sql detail'), { code: '23505' }),
    );
    await expect(
      duplicate.repository.create(
        context,
        plan.providerId,
        CreatePlanSchema.parse({
          code: plan.code,
          name: plan.name,
          priceCurrency: plan.priceCurrency,
          billingInterval: plan.billingInterval,
        }),
      ),
    ).rejects.toMatchObject({
      constructor: ConflictException,
      status: 409,
      response: expect.objectContaining({
        code: 'integrations.plan_code_conflict',
        detail: expect.not.stringContaining('private sql detail'),
      }),
    });

    const dependent = createRepository();
    dependent.setFailure(
      Object.assign(new Error('private sql detail'), { code: '23503' }),
    );
    await expect(
      dependent.repository.delete(context, plan.providerId, plan.id),
    ).rejects.toMatchObject({
      constructor: ConflictException,
      status: 409,
      response: expect.objectContaining({
        code: 'integrations.plan_in_use',
        detail: expect.not.stringContaining('private sql detail'),
      }),
    });
  });

  it('rejects an empty update below the Zod boundary without issuing SQL', async () => {
    const harness = createRepository();
    await expect(
      harness.repository.update(context, plan.providerId, plan.id, {}),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(harness.query).not.toHaveBeenCalled();
  });
});
