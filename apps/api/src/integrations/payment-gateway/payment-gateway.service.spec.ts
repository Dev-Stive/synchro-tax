/**
 * Vérifie que la façade de paiement délègue au moteur commun et journalise
 * les webhooks via la ressource append-only des échanges.
 */
import { describe, expect, it, vi } from 'vitest';

import type { RouteExecutor } from '../route-executor.js';
import type { ExchangesService } from '../../features/integrations/exchanges/exchanges.service.js';
import { PaymentGatewayService } from './payment-gateway.service.js';

const route = {
  providerId: '4a7e4f29-70bf-4f70-ae40-b600a63c6177',
  providerCode: 'notchpay',
  connectionId: 'b6f4a1f7-8b2f-4bfe-bcc9-720fd186910b',
  connectionCode: 'notchpay-production',
  environment: 'production' as const,
  baseUrl: 'https://api.notchpay.co',
};

function createService() {
  const routeExecutor = {
    execute: vi.fn(),
    selectPlatformRoute: vi.fn().mockResolvedValue(route),
  } as unknown as RouteExecutor;
  const exchanges = {
    create: vi.fn().mockResolvedValue('1842'),
  } as unknown as ExchangesService;
  return {
    service: new PaymentGatewayService(routeExecutor, exchanges, []),
    routeExecutor,
    exchanges,
  };
}

describe('PaymentGatewayService', () => {
  it('sélectionne une route de collecte sans contourner le catalogue SQL', async () => {
    const { service, routeExecutor } = createService();

    await expect(
      service.selectCollectionRoute(
        'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb',
        'CM',
      ),
    ).resolves.toEqual(route);
    expect(routeExecutor.selectPlatformRoute).toHaveBeenCalledWith({
      capability: 'payment.collect',
      organizationId: 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb',
      countryCode: 'CM',
    });
  });

  it('épingle la collecte et le statut sur la connexion déjà sélectionnée', async () => {
    const { service, routeExecutor } = createService();
    const payload = { amount: '12500.00', currency: 'XAF' };
    const relatedObject = {
      type: 'integration_subscription_charge',
      id: '934b29dc-316a-4654-83bb-9d499d8196dd',
    };
    const correlationId = 'a43b1d5e-7e56-4ba7-9c2e-79f8bd523456';

    await service.collect({
      organizationId: 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb',
      countryCode: 'CM',
      connectionId: route.connectionId,
      payload,
      relatedObject,
      correlationId,
    });
    await service.verifyStatus({
      organizationId: 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb',
      connectionId: route.connectionId,
      providerReference: 'merchant-reference',
      relatedObject,
      correlationId,
    });

    expect(routeExecutor.execute).toHaveBeenNthCalledWith(1, {
      capability: 'payment.collect',
      organizationId: 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb',
      countryCode: 'CM',
      preferredConnectionId: route.connectionId,
      payload,
      relatedObject,
      correlationId,
      skipSubscriptionCheck: true,
    });
    expect(routeExecutor.execute).toHaveBeenNthCalledWith(2, {
      capability: 'payment.status',
      organizationId: 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb',
      preferredConnectionId: route.connectionId,
      payload: { providerReference: 'merchant-reference' },
      relatedObject,
      correlationId,
      skipSubscriptionCheck: true,
    });
  });

  it('enregistre uniquement les métadonnées minimisées d’un webhook entrant', async () => {
    const { service, exchanges } = createService();

    await service.recordWebhookExchange({
      providerCode: 'notchpay',
      connectionId: route.connectionId,
      correlationId: 'a43b1d5e-7e56-4ba7-9c2e-79f8bd523456',
      chargeId: '934b29dc-316a-4654-83bb-9d499d8196dd',
      eventId: 'provider-event-1',
      eventType: 'payment.complete',
      signatureVerified: true,
    });

    expect(exchanges.create).toHaveBeenCalledWith(
      expect.objectContaining({
        direction: 'inbound',
        operation: 'payment.webhook',
        relatedObject: {
          type: 'integration_subscription_charge',
          id: '934b29dc-316a-4654-83bb-9d499d8196dd',
        },
        requestMeta: expect.objectContaining({
          provider: 'notchpay',
          provider_event_id: 'provider-event-1',
        }),
        responseMeta: { signature_verified: true },
      }),
    );
    const loggedInput = vi.mocked(exchanges.create).mock.calls[0]?.[0];
    expect(loggedInput).not.toHaveProperty('payload');
    expect(loggedInput).not.toHaveProperty('headers');
  });
});
