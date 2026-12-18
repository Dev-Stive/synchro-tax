/**
 * Vérifie les validations Zod et la documentation OpenAPI des souscriptions.
 */
import 'reflect-metadata';

import { describe, expect, it } from 'vitest';

import {
  CreateIntegrationSubscriptionDto,
  CreateIntegrationSubscriptionSchema,
  IntegrationSubscriptionResponse,
  ListIntegrationSubscriptionsResponse,
  ListOrganizationSubscriptionsQueryDto,
  ListOrganizationSubscriptionsQuerySchema,
  ListPlatformSubscriptionsQueryDto,
  ListPlatformSubscriptionsQuerySchema,
  PaymentSubscriptionWebhookResponse,
  StartSubscriptionCheckoutDto,
  StartSubscriptionCheckoutSchema,
  SubscriptionCheckoutResponse,
  UpdateIntegrationSubscriptionDto,
  UpdateIntegrationSubscriptionSchema,
} from './subscriptions.dto';

describe('DTO des souscriptions d’intégration', () => {
  /** Toutes les propriétés publiées sont décrites explicitement pour OpenAPI. */
  it('documente chaque propriété de requête et de réponse', () => {
    for (const model of [
      ListOrganizationSubscriptionsQueryDto,
      ListPlatformSubscriptionsQueryDto,
      CreateIntegrationSubscriptionDto,
      UpdateIntegrationSubscriptionDto,
      StartSubscriptionCheckoutDto,
      IntegrationSubscriptionResponse,
      ListIntegrationSubscriptionsResponse,
      SubscriptionCheckoutResponse,
      PaymentSubscriptionWebhookResponse,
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

  /** Les filtres tenant ne peuvent pas élargir la requête à un autre tenant. */
  it('refuse toute propriété organizationId dans la query organisationnelle', () => {
    expect(
      ListOrganizationSubscriptionsQuerySchema.parse({
        limit: '25',
        status: 'active',
      }),
    ).toMatchObject({ limit: 25, status: 'active' });

    expect(
      ListOrganizationSubscriptionsQuerySchema.safeParse({
        organizationId: 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb',
      }).success,
    ).toBe(false);
    expect(
      ListPlatformSubscriptionsQuerySchema.parse({
        organizationId: 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb',
      }).organizationId,
    ).toBe('c2b97f0b-9d99-485e-aac9-b6f4a61d52bb');
  });

  /** Bornes, UUID, état et longueur du curseur reflètent les contrats HTTP. */
  it('valide les filtres et bornes de pagination', () => {
    expect(
      ListPlatformSubscriptionsQuerySchema.safeParse({
        providerId: 'invalid',
      }).success,
    ).toBe(false);
    expect(
      ListOrganizationSubscriptionsQuerySchema.safeParse({
        limit: '201',
      }).success,
    ).toBe(false);
    expect(
      ListOrganizationSubscriptionsQuerySchema.safeParse({
        status: 'unknown',
      }).success,
    ).toBe(false);
    expect(
      ListOrganizationSubscriptionsQuerySchema.safeParse({
        cursor: 'x'.repeat(2_001),
      }).success,
    ).toBe(false);
  });

  /** Les commandes n’acceptent que des paramètres contrôlés par le client. */
  it('valide strictement les commandes tenant et le canal de checkout', () => {
    const planId = '7c093ade-b4de-4e31-a8d2-73ed7c76dadd';
    expect(CreateIntegrationSubscriptionSchema.parse({ planId })).toEqual({
      planId,
    });
    expect(UpdateIntegrationSubscriptionSchema.parse({ planId })).toEqual({
      planId,
    });
    expect(
      CreateIntegrationSubscriptionSchema.safeParse({
        planId,
        organizationId: 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb',
      }).success,
    ).toBe(false);
    expect(
      StartSubscriptionCheckoutSchema.safeParse({
        paymentMethod: 'mobile_money',
        payerPhone: '+237690000000',
      }).success,
    ).toBe(true);
    expect(
      StartSubscriptionCheckoutSchema.safeParse({
        paymentMethod: 'card',
      }).success,
    ).toBe(false);
  });
});
