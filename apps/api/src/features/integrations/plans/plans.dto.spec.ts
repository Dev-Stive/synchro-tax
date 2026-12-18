/**
 * Focused tests for plan runtime validation and explicit OpenAPI metadata.
 */
import 'reflect-metadata';

import { describe, expect, it } from 'vitest';

import {
  CreatePlanRequest,
  CreatePlanSchema,
  ListPlansQueryDto,
  ListPlansQuerySchema,
  ListPlansResponse,
  PlanResponse,
  UpdatePlanRequest,
  UpdatePlanSchema,
} from './plans.dto';

const createPayload = {
  code: 'standard-monthly',
  name: 'Standard monthly',
  priceCurrency: 'XAF',
  billingInterval: 'monthly',
};

describe('plan DTO schemas', () => {
  it('documents all request and response properties explicitly in OpenAPI', () => {
    for (const model of [
      CreatePlanRequest,
      UpdatePlanRequest,
      ListPlansQueryDto,
      PlanResponse,
      ListPlansResponse,
    ]) {
      const propertyKeys =
        (Reflect.getMetadata(
          'swagger/apiModelPropertiesArray',
          model.prototype,
        ) as string[] | undefined) ?? [];
      expect(propertyKeys.length, model.name).toBeGreaterThan(0);

      for (const propertyKey of propertyKeys) {
        const propertyName = propertyKey.slice(1);
        const metadata = Reflect.getMetadata(
          'swagger/apiModelProperties',
          model.prototype,
          propertyName,
        ) as { description?: string; type?: unknown } | undefined;
        expect(
          metadata?.description,
          `${model.name}.${propertyName}`,
        ).toBeTruthy();
        expect(metadata?.type, `${model.name}.${propertyName}`).toBeDefined();
      }
    }
  });

  it('applies database-aligned creation defaults', () => {
    expect(CreatePlanSchema.parse(createPayload)).toMatchObject({
      priceAmount: '0',
      trialDays: 0,
      includedCapabilities: [],
      isActive: true,
      sortOrder: 0,
    });
  });

  it('validates provider-local codes, currency codes, decimal precision, and capability codes', () => {
    expect(
      CreatePlanSchema.safeParse({
        ...createPayload,
        priceAmount: '9999999999999999.99',
        includedCapabilities: ['payment.collect'],
      }).success,
    ).toBe(true);

    for (const invalid of [
      { code: 'X', name: 'Plan' },
      { priceAmount: '1.001' },
      { priceAmount: '-1.00' },
      { priceAmount: '10000000000000000.00' },
      { priceCurrency: 'xaf' },
      { includedCapabilities: ['not a code'] },
      { includedCapabilities: ['payment.collect', 'payment.collect'] },
    ]) {
      expect(
        CreatePlanSchema.safeParse({ ...createPayload, ...invalid }).success,
      ).toBe(false);
    }
  });

  it('rejects empty or protected-field patches and permits explicit null description', () => {
    expect(UpdatePlanSchema.safeParse({}).success).toBe(false);
    expect(
      UpdatePlanSchema.safeParse({ id: 'plan-id', providerId: 'provider-id' })
        .success,
    ).toBe(false);
    expect(UpdatePlanSchema.parse({ description: null })).toEqual({
      description: null,
    });
  });

  it('validates provider filtering and bounded keyset pagination', () => {
    expect(
      ListPlansQuerySchema.parse({
        providerId: '4a7e4f29-70bf-4f70-ae40-b600a63c6177',
        limit: '25',
      }),
    ).toMatchObject({
      providerId: '4a7e4f29-70bf-4f70-ae40-b600a63c6177',
      limit: 25,
    });
    expect(ListPlansQuerySchema.safeParse({ limit: '201' }).success).toBe(
      false,
    );
    expect(
      ListPlansQuerySchema.safeParse({ providerId: 'invalid' }).success,
    ).toBe(false);
  });
});
