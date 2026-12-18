/**
 * Vérifie les validations Zod et la documentation OpenAPI des événements entrants.
 */
import 'reflect-metadata';

import { describe, expect, it } from 'vitest';

import {
  InboundEventIdSchema,
  InboundEventResponse,
  ListConnectionInboundEventsQueryDto,
  ListConnectionInboundEventsQuerySchema,
  ListInboundEventsQueryDto,
  ListInboundEventsQuerySchema,
  ListInboundEventsResponse,
} from './inbound-events.dto';

describe('DTO des événements entrants', () => {
  /** Exige une description et un type OpenAPI sur chaque propriété publique. */
  it('documente toutes les propriétés des modèles publiés', () => {
    for (const model of [
      InboundEventResponse,
      ListInboundEventsQueryDto,
      ListConnectionInboundEventsQueryDto,
      ListInboundEventsResponse,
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

  /** Valide les statuts, la pagination et interdit l’exposition d’un payload brut. */
  it('valide les filtres stricts et les bornes temporelles', () => {
    expect(
      ListInboundEventsQuerySchema.parse({
        limit: '15',
        signatureVerified: 'true',
        processingStatus: 'pending',
        eventType: 'payment.succeeded',
      }),
    ).toMatchObject({
      limit: 15,
      signatureVerified: 'true',
      processingStatus: 'pending',
    });
    expect(ListInboundEventsQuerySchema.parse({}).limit).toBe(50);
    expect(
      ListInboundEventsQuerySchema.safeParse({
        from: '2026-12-31T00:00:00Z',
        to: '2026-12-01T00:00:00Z',
      }).success,
    ).toBe(false);
    expect(
      ListInboundEventsQuerySchema.safeParse({ payload: '{}' }).success,
    ).toBe(false);
    expect(
      ListInboundEventsQuerySchema.safeParse({ organizationId: 'tenant-id' })
        .success,
    ).toBe(false);
    expect(
      ListConnectionInboundEventsQuerySchema.safeParse({
        connectionId: '1d2b04c7-8fa9-4be3-a2d5-0d8c88ea118a',
      }).success,
    ).toBe(false);
  });

  /** Préserve les identifiants bigint en chaîne sans accepter un dépassement. */
  it('valide les identifiants bigint sans conversion numérique', () => {
    expect(InboundEventIdSchema.parse('9274')).toBe('9274');
    expect(InboundEventIdSchema.safeParse('9223372036854775808').success).toBe(
      false,
    );
    expect(InboundEventIdSchema.safeParse('00').success).toBe(false);
  });
});
