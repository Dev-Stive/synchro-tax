/**
 * Tests des contrats Zod et OpenAPI du modèle de lecture de santé.
 */
import 'reflect-metadata';

import { describe, expect, it } from 'vitest';

import {
  IntegrationHealthResponse,
  ListIntegrationHealthQueryDto,
  ListIntegrationHealthQuerySchema,
  ListIntegrationHealthResponse,
} from './health.dto';

describe('integration health DTOs', () => {
  /** Ensures all published properties include concrete Swagger metadata. */
  it('documents every query and response property in OpenAPI', () => {
    for (const model of [
      ListIntegrationHealthQueryDto,
      IntegrationHealthResponse,
      ListIntegrationHealthResponse,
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

  /** Applies bounded pagination defaults and accepts exact filters. */
  it('parses valid filters and defaults page size', () => {
    expect(
      ListIntegrationHealthQuerySchema.parse({
        state: 'half_open',
        capabilityCode: 'payment.collect',
        connectionId: '469e5527-99b3-4fea-88a0-368a83d00d80',
      }),
    ).toEqual({
      limit: 50,
      state: 'half_open',
      capabilityCode: 'payment.collect',
      connectionId: '469e5527-99b3-4fea-88a0-368a83d00d80',
    });
  });

  /** Rejects invalid enums, UUIDs, bounds, and fields that are not filters. */
  it('rejects invalid filters and unsupported query properties', () => {
    expect(
      ListIntegrationHealthQuerySchema.safeParse({ state: 'unknown' }).success,
    ).toBe(false);
    expect(
      ListIntegrationHealthQuerySchema.safeParse({ limit: '201' }).success,
    ).toBe(false);
    expect(
      ListIntegrationHealthQuerySchema.safeParse({ providerId: 'not-a-uuid' })
        .success,
    ).toBe(false);
    expect(
      ListIntegrationHealthQuerySchema.safeParse({
        organizationId: 'client-id',
      }).success,
    ).toBe(false);
  });
});
