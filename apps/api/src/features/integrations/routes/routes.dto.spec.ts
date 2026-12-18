/**
 * Tests des contrats Zod et OpenAPI de la ressource des routes.
 */
import 'reflect-metadata';

import { describe, expect, it } from 'vitest';

import {
  CreateOrganizationIntegrationRouteRequest,
  CreateOrganizationIntegrationRouteSchema,
  CreatePlatformIntegrationRouteRequest,
  CreatePlatformIntegrationRouteSchema,
  IntegrationRouteResponse,
  ListIntegrationRoutesResponse,
  ListOrganizationIntegrationRoutesQueryDto,
  ListOrganizationIntegrationRoutesQuerySchema,
  ListPlatformIntegrationRoutesQueryDto,
  ListPlatformIntegrationRoutesQuerySchema,
  UpdateOrganizationIntegrationRouteRequest,
  UpdateOrganizationIntegrationRouteSchema,
  UpdatePlatformIntegrationRouteRequest,
  UpdatePlatformIntegrationRouteSchema,
} from './routes.dto';

describe('DTO des routes d’intégration', () => {
  /** Vérifie que chaque propriété publiée comporte une description OpenAPI. */
  it('documente chaque propriété des modèles OpenAPI', () => {
    const models = [
      CreatePlatformIntegrationRouteRequest,
      CreateOrganizationIntegrationRouteRequest,
      UpdatePlatformIntegrationRouteRequest,
      UpdateOrganizationIntegrationRouteRequest,
      IntegrationRouteResponse,
      ListPlatformIntegrationRoutesQueryDto,
      ListOrganizationIntegrationRoutesQueryDto,
      ListIntegrationRoutesResponse,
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

  /** Exige une seule étape concrète ou un seul mécanisme de repli. */
  it('valide la configuration exclusive capacité/repli', () => {
    const base = {
      capabilityCode: 'payment.collect',
      priority: 1,
    };

    expect(
      CreatePlatformIntegrationRouteSchema.safeParse({
        ...base,
        routeScope: 'platform',
        capabilityId: '469e5527-99b3-4fea-88a0-368a83d00d80',
      }).success,
    ).toBe(true);
    expect(
      CreateOrganizationIntegrationRouteSchema.safeParse({
        ...base,
        fallbackKind: 'queue',
      }).success,
    ).toBe(true);
    expect(
      CreateOrganizationIntegrationRouteSchema.safeParse(base).success,
    ).toBe(false);
    expect(
      CreateOrganizationIntegrationRouteSchema.safeParse({
        ...base,
        capabilityId: '469e5527-99b3-4fea-88a0-368a83d00d80',
        fallbackKind: 'queue',
      }).success,
    ).toBe(false);
  });

  /** Applique les contraintes pays et interdit toute portée organisation fournie par le client. */
  it('refuse les portées et propriétés incompatibles', () => {
    const route = {
      capabilityCode: 'payment.collect',
      priority: 1,
      capabilityId: '469e5527-99b3-4fea-88a0-368a83d00d80',
    };

    expect(
      CreatePlatformIntegrationRouteSchema.safeParse({
        ...route,
        routeScope: 'country',
      }).success,
    ).toBe(false);
    expect(
      CreatePlatformIntegrationRouteSchema.safeParse({
        ...route,
        routeScope: 'platform',
        countryCode: 'CM',
      }).success,
    ).toBe(false);
    expect(
      CreateOrganizationIntegrationRouteSchema.safeParse({
        ...route,
        organizationId: 'client-controlled',
      }).success,
    ).toBe(false);
    expect(
      ListOrganizationIntegrationRoutesQuerySchema.safeParse({
        organizationId: 'client-controlled',
      }).success,
    ).toBe(false);
  });

  /** Vérifie la validation des patches, filtres et bornes de pagination. */
  it('valide les patches non vides et les filtres de liste', () => {
    expect(UpdatePlatformIntegrationRouteSchema.safeParse({}).success).toBe(
      false,
    );
    expect(
      UpdateOrganizationIntegrationRouteSchema.safeParse({
        routeScope: 'country',
      }).success,
    ).toBe(false);
    expect(
      UpdatePlatformIntegrationRouteSchema.safeParse({
        priority: 12,
      }).success,
    ).toBe(true);

    expect(
      ListPlatformIntegrationRoutesQuerySchema.parse({
        limit: '25',
        routeScope: 'country',
        countryCode: 'CM',
        isEnabled: 'true',
      }),
    ).toMatchObject({
      limit: 25,
      routeScope: 'country',
      countryCode: 'CM',
      isEnabled: 'true',
    });
    expect(
      ListOrganizationIntegrationRoutesQuerySchema.safeParse({
        limit: '201',
      }).success,
    ).toBe(false);
  });
});
