/**
 * Vérifie les validations Zod et la documentation OpenAPI des échanges.
 */
import 'reflect-metadata';

import { describe, expect, it } from 'vitest';

import {
  ExchangeIdSchema,
  ExchangeResponse,
  ListConnectionExchangesQueryDto,
  ListConnectionExchangesQuerySchema,
  ListExchangesQueryDto,
  ListExchangesQuerySchema,
  ListExchangesResponse,
} from './exchanges.dto';

describe('DTO des échanges', () => {
  /** Exige une description et un type OpenAPI sur chaque propriété publique. */
  it('documente toutes les propriétés des modèles publiés', () => {
    for (const model of [
      ExchangeResponse,
      ListExchangesQueryDto,
      ListConnectionExchangesQueryDto,
      ListExchangesResponse,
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

  /** Normalise les filtres et refuse les bornes temporelles inversées. */
  it('valide les filtres, les dates et les valeurs par défaut de pagination', () => {
    expect(
      ListExchangesQuerySchema.parse({
        limit: '20',
        connectionId: '1d2b04c7-8fa9-4be3-a2d5-0d8c88ea118a',
        direction: 'outbound',
        from: '2026-12-01T00:00:00Z',
        to: '2026-12-31T23:59:59Z',
      }),
    ).toMatchObject({ limit: 20, direction: 'outbound' });
    expect(ListExchangesQuerySchema.parse({}).limit).toBe(50);
    expect(
      ListExchangesQuerySchema.safeParse({
        from: '2026-12-31T00:00:00Z',
        to: '2026-12-01T00:00:00Z',
      }).success,
    ).toBe(false);
    expect(
      ListConnectionExchangesQuerySchema.safeParse({
        connectionId: '1d2b04c7-8fa9-4be3-a2d5-0d8c88ea118a',
      }).success,
    ).toBe(false);
    expect(
      ListExchangesQuerySchema.safeParse({ organizationId: 'tenant-id' })
        .success,
    ).toBe(false);
  });

  /** Préserve les identifiants bigint en chaîne sans accepter un dépassement. */
  it('valide les identifiants bigint positifs sans perte de précision', () => {
    expect(ExchangeIdSchema.parse('9223372036854775807')).toBe(
      '9223372036854775807',
    );
    expect(ExchangeIdSchema.safeParse('9223372036854775808').success).toBe(
      false,
    );
    expect(ExchangeIdSchema.safeParse('0').success).toBe(false);
    expect(ExchangeIdSchema.safeParse('1.5').success).toBe(false);
  });
});
