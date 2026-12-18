import 'reflect-metadata';

import { describe, expect, it } from 'vitest';

import {
  CapabilityCodeSchema,
  CapabilityTypeResponse,
  ListCapabilityTypesQueryDto,
  ListCapabilityTypesResponseDto,
  ListCapabilityTypesQuerySchema,
} from './capability-types.dto';

describe('capability type contracts', () => {
  it('documents every response and query property with an explicit type and description', () => {
    for (const model of [
      CapabilityTypeResponse,
      ListCapabilityTypesQueryDto,
      ListCapabilityTypesResponseDto,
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

  it('defaults the page size and accepts category, search, and a code cursor', () => {
    expect(
      ListCapabilityTypesQuerySchema.parse({
        category: 'payment',
        q: 'collect',
        cursor: 'payment.collect',
      }),
    ).toEqual({
      limit: 50,
      category: 'payment',
      q: 'collect',
      cursor: 'payment.collect',
    });
  });

  it('rejects invalid codes, page sizes, and unknown query properties', () => {
    expect(CapabilityCodeSchema.safeParse('Payment.Collect').success).toBe(
      false,
    );
    expect(
      ListCapabilityTypesQuerySchema.safeParse({ limit: 201 }).success,
    ).toBe(false);
    expect(
      ListCapabilityTypesQuerySchema.safeParse({ unexpected: 'value' }).success,
    ).toBe(false);
  });
});
