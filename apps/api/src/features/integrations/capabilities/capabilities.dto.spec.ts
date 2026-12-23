/**
 * Tests des contrats runtime et OpenAPI de la ressource capacités.
 *
 * Les assertions couvrent les bornes SQL, les valeurs par défaut, le patch
 * non vide, l'immuabilité du code métier et la documentation de chaque champ.
 */
import 'reflect-metadata';

import { describe, expect, it } from 'vitest';

import {
  CapabilityResponse,
  CreateCapabilityRequest,
  CreateCapabilitySchema,
  ListCapabilitiesQueryDto,
  ListCapabilitiesQuerySchema,
  ListCapabilitiesResponse,
  UpdateCapabilityRequest,
  UpdateCapabilitySchema,
} from './capabilities.dto';

/** Charge de création minimale valide pour les variantes de test. */
const createPayload = { capabilityCode: 'payment.collect' };

describe('capability DTO schemas', () => {
  /** Exige des descriptions et types concrets pour chaque propriété OpenAPI. */
  it('documents every request and response property in OpenAPI', () => {
    const models = [
      CreateCapabilityRequest,
      UpdateCapabilityRequest,
      ListCapabilitiesQueryDto,
      CapabilityResponse,
      ListCapabilitiesResponse,
    ];

    for (const model of models) {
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

  /** Utilise les valeurs par défaut définies dans la migration 0015. */
  it('applies database-aligned defaults for a new disabled capability', () => {
    expect(CreateCapabilitySchema.parse(createPayload)).toEqual({
      capabilityCode: 'payment.collect',
      mode: 'disabled',
      isEnabled: false,
      timeoutMs: 10_000,
      maxRetries: 3,
      breakerThreshold: 5,
      breakerCooldownSeconds: 60,
    });
  });

  /** Rejette les bornes qui dépasseraient les colonnes ou contraintes PostgreSQL. */
  it('validates timeout, retry, breaker and mode constraints', () => {
    expect(
      CreateCapabilitySchema.safeParse({
        ...createPayload,
        timeoutMs: 499,
      }).success,
    ).toBe(false);
    expect(
      CreateCapabilitySchema.safeParse({
        ...createPayload,
        timeoutMs: 120_001,
      }).success,
    ).toBe(false);
    expect(
      CreateCapabilitySchema.safeParse({
        ...createPayload,
        maxRetries: 11,
      }).success,
    ).toBe(false);
    expect(
      CreateCapabilitySchema.safeParse({
        ...createPayload,
        breakerThreshold: 32_768,
      }).success,
    ).toBe(false);
    expect(
      CreateCapabilitySchema.safeParse({
        ...createPayload,
        breakerCooldownSeconds: 0,
      }).success,
    ).toBe(false);
    expect(
      CreateCapabilitySchema.safeParse({
        ...createPayload,
        mode: 'unknown',
      }).success,
    ).toBe(false);
  });

  /** Refuse les états incohérents et les champs protégés soumis au serveur. */
  it('rejects enabled disabled-mode configurations and protected fields', () => {
    expect(
      CreateCapabilitySchema.safeParse({
        ...createPayload,
        mode: 'disabled',
        isEnabled: true,
      }).success,
    ).toBe(false);
    expect(
      CreateCapabilitySchema.safeParse({
        ...createPayload,
        lastVerifiedAt: '2026-10-12T10:15:00.000Z',
      }).success,
    ).toBe(false);
  });

  /** Garde le patch non vide et immuable sur le code lié aux routes. */
  it('requires a non-empty patch and prevents changing the capability code', () => {
    expect(UpdateCapabilitySchema.safeParse({}).success).toBe(false);
    expect(
      UpdateCapabilitySchema.safeParse({
        capabilityCode: 'tax.declaration.submit',
      }).success,
    ).toBe(false);
    expect(
      UpdateCapabilitySchema.parse({
        breakerCooldownSeconds: 120,
      }),
    ).toEqual({ breakerCooldownSeconds: 120 });
  });

  /** Accepte les filtres validés et impose les limites de pagination. */
  it('validates query filters and page bounds', () => {
    expect(
      ListCapabilitiesQuerySchema.parse({
        limit: '25',
        isEnabled: 'false',
        capabilityCode: 'payment.collect',
      }),
    ).toMatchObject({
      limit: 25,
      isEnabled: 'false',
      capabilityCode: 'payment.collect',
    });
    expect(
      ListCapabilitiesQuerySchema.safeParse({ limit: '201' }).success,
    ).toBe(false);
    expect(
      ListCapabilitiesQuerySchema.safeParse({
        connectionId: 'not-a-uuid',
      }).success,
    ).toBe(false);
  });
});
